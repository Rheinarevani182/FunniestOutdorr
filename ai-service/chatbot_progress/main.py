import json
import os
import re
import time
from pathlib import Path
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from .rag import retrieve, load_catalog, SYSTEM_PROMPT
from .routing import route

HERE=Path(__file__).resolve().parent
load_dotenv(HERE.parent/'.env')
app=FastAPI(title='Funniest AI - Independent RAG Prototype',version='0.3.0')

class Message(BaseModel):
    role: Literal['user','assistant']
    content: str=Field(min_length=1,max_length=2000)

class ChatRequest(BaseModel):
    message: str=Field(min_length=1,max_length=1000)
    history: list[Message]=Field(default_factory=list,max_length=8)

def generate(context, message, history):
    key=os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_API_KEY')
    primary=os.getenv('GEMINI_MODEL','gemini-3.8-flash').removeprefix('models/')
    if not key: raise HTTPException(503,'GEMINI_API_KEY belum tersedia di ai-service/.env')
    if not re.fullmatch(r'[A-Za-z0-9._-]+',primary): raise HTTPException(503,'Nama model tidak valid')
    fallbacks=[m for m in ('gemini-3.7-flash','gemini-3.5-flash','gemini-3.5-flash-lite') if m!=primary]
    candidates_models=[primary]+fallbacks
    last_error=None
    for model in candidates_models:
        payload={'systemInstruction':{'parts':[{'text':SYSTEM_PROMPT+' Jawab maksimal sekitar 120 kata, tanpa Markdown, kecuali pengguna meminta detail.'}]},'contents':[{'role':'user','parts':[{'text':json.dumps({'context':context,'history':history,'question':message},ensure_ascii=False)}]}],'generationConfig':{'temperature':0.2,'maxOutputTokens':2048}}
        if model.startswith('gemini-3.'):
            payload['generationConfig']['thinkingConfig']={'thinkingLevel':'LOW'}
        try:
            with httpx.Client(timeout=25) as client:
                response=client.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',headers={'x-goog-api-key':key},json=payload)
            if response.status_code!=200:
                code=response.status_code
                detail=''
                try: detail=response.json().get('error',{}).get('message','')
                except Exception: pass
                print(f'[chatbot] Gemini HTTP {code} ({model}): {detail}',flush=True)
                last_error=HTTPException(503,f'Gemini HTTP {code}. {detail or "Periksa API key, model, kuota, atau akses akun."}')
                if code in (400,404,429,503):
                    continue
                raise last_error
            data=response.json()
            candidates=data.get('candidates') or []
            candidate=candidates[0] if candidates else {}
            reason=candidate.get('finishReason') or data.get('promptFeedback',{}).get('blockReason') or 'UNKNOWN'
            parts=candidate.get('content',{}).get('parts',[])
            answer='\n'.join(p['text'] for p in parts if 'text' in p and not p.get('thought')).strip()
            if not answer or reason=='MAX_TOKENS':
                raise HTTPException(503,f'Respons Gemini kosong atau terpotong (finishReason: {reason}).')
            return answer,model
        except HTTPException: raise
        except httpx.TimeoutException:
            last_error=HTTPException(503,'Gemini timeout setelah 25 detik.')
            continue
        except httpx.HTTPError:
            raise HTTPException(503,'Koneksi ke Gemini gagal.')
        except (ValueError,KeyError,IndexError,TypeError):
            raise HTTPException(503,'Format respons Gemini tidak valid.')
    raise last_error or HTTPException(503,'Semua model Gemini sedang tidak tersedia.')

@app.get('/',response_class=HTMLResponse)
def home(): return (HERE/'index.html').read_text(encoding='utf-8')

@app.get('/health')
def health():
    return {'status':'ok','catalog_count':len(load_catalog()),'retrieval':'weighted-keyword-fuzzy','api_key_configured':bool(os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_API_KEY')),'database_required':False}

@app.post('/retrieve')
def inspect_retrieval(payload: ChatRequest):
    return retrieve(payload.message,[h.model_dump() for h in payload.history])

@app.post('/chat')
def chat(payload: ChatRequest):
    if not payload.message.strip(): raise HTTPException(422,'Pesan tidak boleh kosong')
    t=time.perf_counter(); history=[h.model_dump() for h in payload.history]
    direct=route(payload.message,history)
    if direct:
        return {'answer':direct['answer'],'model':None,'mode':direct['mode'],'warning':None,'retrieval':'exact-local-routing','retrieved_product_ids':direct['product_ids'],'retrieved_faq_ids':direct['faq_ids'],'latency_ms':round((time.perf_counter()-t)*1000,2)}
    context=retrieve(payload.message,history)
    mode='rag-gemini'; warning=None
    try:
        answer,model=generate(context,payload.message,history)
    except HTTPException as exc:
        warning=str(exc.detail)
        model=None; mode='catalog-fallback'
        lines=['Gemini sedang tidak tersedia. Berikut kandidat data katalog lokal (bukan jawaban Gemini).']
        for p in context['catalog'][:4]:
            lines.append(f"{p['name']} ({p['product_id']})")
            for day in range(1,5):
                price=p.get(f'price_{day}d')
                if price is not None:
                    label='Harga jual' if p.get('product_type')=='sold_product' else f'{day} hari'
                    if p.get('product_type')=='sold_product' and day!=1: continue
                    lines.append(f"{label}: Rp{price:,.0f}".replace(',','.'))
        if not context['catalog']: lines.append('Tidak ada kandidat produk. Silakan coba kata kunci produk atau hubungi admin.')
        lines.append('Tarif merupakan snapshot katalog; stok dan harga aktual perlu dikonfirmasi.')
        answer='\n'.join(lines)
    return {'answer':answer,'model':model,'mode':mode,'warning':warning,'retrieval':context['retrieval'],'retrieved_product_ids':[p['product_id'] for p in context['catalog']],'retrieved_faq_ids':[p['id'] for p in context['faq']],'latency_ms':round((time.perf_counter()-t)*1000,2)}
