"""Conservative fast path: exact catalog match or narrow business FAQ."""
import re
from .rag import load_catalog, load_faq


def normalize(s):
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9\- ]', ' ', s.lower())).strip()


def rupiah(value):
    return 'Rp' + format(value, ',.0f').replace(',', '.')


def product_match(text, catalog):
    text = normalize(text)
    found = []
    for p in catalog:
        name = normalize(p['name'])
        aliases = [name]
        if p['product_id'] == 'P017':
            aliases += ['tenda 4-5 orang', 'tenda 4-5p', 'tnda 4-5 orang']
        if p['product_id'] == 'P016':
            aliases += ['tenda 3-4 orang', 'tenda 3-4p']
        if p['product_id'] == 'P015':
            aliases += ['tenda 2 orang', 'tenda 2p']
        if p['product_id'] == 'P018':
            aliases += ['tenda 6 orang', 'tenda 6p']
        if p['product_id'] == 'P034': aliases += ['sb']
        if p['product_id'] == 'P037': aliases += ['tp']
        for a in aliases:
            if a and re.search(r'(?<![\w-])'+re.escape(a)+r'(?![\w-])', text):
                found.append((p,a))
    # Discard matches strictly contained in a longer matched name (e.g. Flysheet in Paket Flysheet).
    found = [(p,a) for p,a in found if not any(a != b and re.search(r'(?<![\w-])'+re.escape(a)+r'(?![\w-])',b) for _,b in found)]
    unique = {p['product_id']:(p,a) for p,a in sorted(found,key=lambda x:len(x[1]))}
    return next(iter(unique.values())) if len(unique)==1 else (None,None)


def route(message, history, catalog=None, faq=None):
    catalog=load_catalog() if catalog is None else catalog
    faq=load_faq() if faq is None else faq
    q=normalize(message)
    # FUNO_FINAL: exact greetings and simple package explanations, without network.
    q = re.sub(r'^(?:halo|hai|halp|hello|hi)(?: funo)?(?: |$)', '', q, count=1).strip()
    if not q or re.fullmatch(r'(?:kamu siapa|siapa kamu|siapa funo|apa itu funo|funo itu apa|perkenalkan diri)', q):
        return {'answer':'Halo, Sobat Outdoor! Aku FUNO, asisten Funniest Outdoor. Aku siap membantu mencari perlengkapan, tarif sewa, dan panduan reservasi. Kamu mau merencanakan perjalanan ke mana?', 'mode':'faq-direct','product_ids':[],'faq_ids':[]}
    package_query = re.sub(r' (?:ya|dong|kah|nih)$', '', q)
    p, alias = product_match(package_query, catalog)
    if p and p.get('product_type') == 'bundle' and p.get('rincian'):
        rest = package_query.replace(alias, '', 1).strip()
        if rest in ('apa', 'itu apa', 'apa itu', 'apa isinya', 'isinya apa', 'apa saja isinya', 'jelaskan', 'jelasin', 'apa isi', 'apa saja isi', 'isi', 'rincian'):
            prices = [f"{d} hari: {rupiah(p[f'price_{d}d'])}" for d in range(1,5) if isinstance(p.get(f'price_{d}d'), (int,float)) and p[f'price_{d}d'] >= 0]
            lines = [f"{p['name']} berisi perlengkapan berikut:", str(p['rincian']).rstrip('. ') + '.']
            if prices: lines.extend(['', 'Tarif pada katalog:', *prices])
            lines.extend(['', 'Harga dan ketersediaan aktual perlu dikonfirmasi melalui website atau admin. Mau sewa untuk berapa hari?'])
            return {'answer':'\n'.join(lines),'mode':'catalog-direct','product_ids':[p['product_id']],'faq_ids':[]}
    fs={f['id']:f['answer'] for f in faq}
    # Explicit phrases only; do not treat payment status or availability as confirmed.
    for pattern, ids in [
        (r'(?:bagaimana|gimana|cara|bagaimana cara|gimana cara) (?:melakukan )?(?:reservasi|booking|pesan|sewa)(?: alat| perlengkapan)?(?: di funniest outdoor)?', ['FAQ01','FAQ02']),
        (r'(?:berapa|berapa persen|berapa besar) (?:dp|uang muka)(?: yang harus dibayar(?:kan)?| reservasi| sewa)?(?: untuk reservasi)?', ['FAQ02']),
        (r'(?:apa|apa saja) (?:jaminan|persyaratan|syarat)(?: untuk)?(?: menyewa alat| sewa| saat pengambilan| untuk sewa)?', ['FAQ03']),
    ]:
        if re.fullmatch(pattern,q) and all(i in fs for i in ids):
            return {'answer':'\n\n'.join(fs[i] for i in ids),'mode':'faq-direct','product_ids':[],'faq_ids':ids}
    if re.search(r'\b(stok|tersedia|besok|tanggal|diskon|total|berapa pcs|jumlah|bayar|lunas|bandingkan|rekomendasi)\b',q):
        return None
    if re.fullmatch(r'(?:apa isi|apa saja isi|isi|rincian) paket .+',q):
        product, alias = product_match(q,catalog)
        if product and product.get('product_type')=='bundle' and product.get('rincian'):
            prefix=q.replace(alias,'',1).strip()
            if prefix in ('apa isi','apa saja isi','isi','rincian'):
                return {'answer':f"Isi {product['name']}: {product['rincian']}.\n\nKonfirmasi ketersediaan aktual melalui website atau admin.",'mode':'catalog-direct','product_ids':[product['product_id']],'faq_ids':[]}
    if not re.search(r'\b(harga|tarif|biaya|berapa)\b',q):
        return None
    days=re.findall(r'\b(\d+)\s*hari\b',q)
    if len(days)!=1 or int(days[0]) not in (1,2,3,4): return None
    p,alias=product_match(q,catalog)
    if p:
        # Allow only simple single-product price questions; other requests go to Gemini.
        rest=q.replace(alias,'',1)
    else:
        # Only immediate prior user message; no guessing from assistant-generated text.
        if not re.fullmatch(r'(?:kalau|kalo) (?:disewa |sewa |untuk )?(?:selama )?\d+ hari(?: berapa(?: harganya)?| harganya berapa)?',q): return None
        prev=next((h['content'] for h in reversed(history) if h['role']=='user'),'')
        p,alias=product_match(prev,catalog)
        if not p or not re.search(r'\b(harga|tarif|biaya|berapa)\b',normalize(prev)):return None
        rest=q
    if not p or p.get('product_type') not in ('individual_rental','bundle'): return None
    rest=re.sub(r'\b\d+\s*hari\b','',rest)
    allowed=set('harga harganya tarif biaya sewa disewa menyewa untuk selama berapa kalau kalo saya aku mau dong ya kah tolong'.split())
    if set(rest.split())-allowed:return None
    d=int(days[0]); price=p.get(f'price_{d}d')
    if not isinstance(price,(int,float)) or price<0: return None
    return {'answer':f"Tarif katalog {p['name']} untuk {d} hari adalah {rupiah(price)} per unit/paket.\n\nHarga ini merupakan snapshot katalog. Konfirmasi harga aktual dan stok melalui website atau admin.", 'mode':'catalog-direct','product_ids':[p['product_id']],'faq_ids':[]}
