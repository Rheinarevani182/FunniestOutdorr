import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from .benchmark import run

class TestBenchmark(unittest.TestCase):
    @patch('chatbot_progress.benchmark.httpx.Client')
    def test_csv_records_failures_and_no_fake_accuracy(self,client):
        c=client.return_value.__enter__.return_value
        c.get.return_value.json.return_value={'status':'ok'}
        c.post.return_value.status_code=200
        c.post.return_value.json.return_value={'answer':'Fallback','mode':'catalog-fallback','retrieved_product_ids':[]}
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'out.csv';rows=run('http://localhost:8001','local',p)
            self.assertEqual(len(rows),6);self.assertTrue(p.exists());self.assertTrue(all(r['structural_check']=='FAIL' and r['answer_correct']=='' for r in rows))
