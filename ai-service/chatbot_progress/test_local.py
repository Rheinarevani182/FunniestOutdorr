import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from fastapi import HTTPException
from .main import app
from .rag import retrieve
from .routing import route

SAMPLE=[{'product_id':'P017','name':'Tenda 4-5P (4-5 Orang)','category':'Tenda 2 Layer','product_type':'individual_rental','price_1d':40000,'price_2d':50000,'price_3d':60000,'rincian':'Tenda dome double layer kapasitas 4-5 orang'},{'product_id':'P001','name':'Paket Tektok','category':'Paket Bundle','product_type':'bundle','price_1d':47000,'synonyms':'paket tektok day hike','rincian':'Sepatu, Hydropack, Trekking Pole, Headlamp, Baterai AAA'}]
class TestPrototype(unittest.TestCase):
    def test_retrieval(self):
        self.assertEqual(retrieve('Harga tenda 4 orang 2 hari?',[],SAMPLE,[])['catalog'][0]['product_id'],'P017')
    def test_bundle(self):
        self.assertEqual(retrieve('Paket Tektok',[],SAMPLE,[])['catalog'][0]['product_id'],'P001')
    def test_price(self):
        self.assertEqual(retrieve('tenda',[],SAMPLE,[])['catalog'][0]['price_2d'],50000)
    def test_validation(self):
        self.assertEqual(TestClient(app).post('/chat',json={'message':''}).status_code,422)
    def test_chat_contract(self):
        with patch('chatbot_progress.main.route',return_value=None),patch('chatbot_progress.main.retrieve',return_value={'catalog':SAMPLE,'faq':[],'retrieval':'test'}),patch('chatbot_progress.main.generate',return_value=('Jawaban pengujian tiruan','mock')):
            r=TestClient(app).post('/chat',json={'message':'tenda'})
            self.assertEqual(r.status_code,200);self.assertEqual(r.json()['mode'],'rag-gemini');self.assertIn('P017',r.json()['retrieved_product_ids'])
    def test_fallback(self):
        with patch('chatbot_progress.main.route',return_value=None),patch('chatbot_progress.main.retrieve',return_value={'catalog':SAMPLE,'faq':[],'retrieval':'test'}),patch('chatbot_progress.main.generate',side_effect=HTTPException(503,'Gemini timeout')):
            r=TestClient(app).post('/chat',json={'message':'tenda'})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()['mode'],'catalog-fallback')
            self.assertIn('Rp50.000',r.json()['answer'])
            self.assertIn('timeout',r.json()['warning'])
    def test_direct_price(self):
        r=route('Harga tenda 4-5 orang 2 hari?',[],SAMPLE,[])
        self.assertIn('Rp50.000',r['answer'])
        self.assertEqual(r['mode'],'catalog-direct')
    def test_followup(self):
        h=[{'role':'user','content':'Harga tenda 4-5 orang 2 hari?'}]
        self.assertIn('Rp60.000',route('Kalau disewa selama 3 hari berapa harganya?',h,SAMPLE,[])['answer'])
    def test_ambiguous_price(self):
        self.assertIsNone(route('Harga tenda 4 orang 2 hari?',[],SAMPLE,[]))
    def test_no_stock_claim(self):
        self.assertIsNone(route('Harga tenda 4-5 orang 2 hari tersedia besok?',[],SAMPLE,[]))
    def test_faq(self):
        f=[{'id':'FAQ02','answer':'DP 50% setelah verifikasi.'}]
        self.assertEqual(route('Berapa DP reservasi?',[],SAMPLE,f)['mode'],'faq-direct')
    def test_payment_status_not_direct(self):
        self.assertIsNone(route('DP saya sudah dibayar apakah berhasil?',[],SAMPLE,[]))
    def test_direct_endpoint_no_gemini(self):
        with patch('chatbot_progress.routing.load_catalog',return_value=SAMPLE),patch('chatbot_progress.routing.load_faq',return_value=[]),patch('chatbot_progress.main.generate') as g:
            r=TestClient(app).post('/chat',json={'message':'Harga tenda 4-5 orang 2 hari?'})
            self.assertEqual(r.json()['mode'],'catalog-direct');g.assert_not_called()
    def test_direct_bundle_details(self):
        self.assertIn('Hydropack',route('Apa isi Paket Tektok?',[],SAMPLE,[])['answer'])
    def test_home(self):
        self.assertEqual(TestClient(app).get('/').status_code,200)
if __name__=='__main__':unittest.main()
