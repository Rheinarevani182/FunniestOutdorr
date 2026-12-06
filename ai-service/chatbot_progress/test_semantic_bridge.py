import unittest
from unittest.mock import patch, MagicMock
import httpx
from .semantic_bridge import semantic_ids, blend

class TestSemanticBridge(unittest.TestCase):
    @patch.dict('os.environ',{'CHATBOT_SEMANTIC_URL':''})
    @patch('chatbot_progress.semantic_bridge.httpx.Client')
    def test_disabled(self,client):
        self.assertEqual(semantic_ids('tenda'),[]);client.assert_not_called()
    @patch.dict('os.environ',{'CHATBOT_SEMANTIC_URL':'http://127.0.0.1:8000'})
    @patch('chatbot_progress.semantic_bridge.httpx.Client')
    def test_neural(self,client):
        r=client.return_value.__enter__.return_value.post.return_value
        r.json.return_value={'mode':'custom-neural-biencoder','ids':['P017','P017','P016']}
        self.assertEqual(semantic_ids('tenda'),['P017','P016'])
    @patch.dict('os.environ',{'CHATBOT_SEMANTIC_URL':'http://127.0.0.1:8000'})
    @patch('chatbot_progress.semantic_bridge.httpx.Client')
    def test_fallback(self,client):
        client.return_value.__enter__.return_value.post.side_effect=httpx.ConnectError('offline')
        self.assertEqual(semantic_ids('tenda'),[])
    @patch.dict('os.environ',{'CHATBOT_SEMANTIC_URL':'http://127.0.0.1:8000'})
    @patch('chatbot_progress.semantic_bridge.httpx.Client')
    def test_keyword_mode_not_neural(self,client):
        client.return_value.__enter__.return_value.post.return_value.json.return_value={'mode':'keyword-fallback','ids':['P017']}
        self.assertEqual(semantic_ids('tenda'),[])
    def test_blend(self):
        a={'product_id':'P001','product_type':'bundle'};b={'product_id':'P017'};c={'product_id':'P016'}
        result,active=blend([a,b],['P016','missing'],[a,b,c],3)
        self.assertEqual([x['product_id'] for x in result],['P001','P016','P017']);self.assertTrue(active)
    def test_invalid_ids(self):
        a={'product_id':'P001','product_type':'bundle'}
        self.assertEqual(blend([a],['P001','unknown'],[a],3),([a],False))
