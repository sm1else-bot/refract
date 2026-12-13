import json
import logging
from .contracts import now


class JsonFormatter(logging.Formatter):
    def format(self, record):
        data={'timestamp':now(),'level':record.levelname,'logger':record.name,'message':record.getMessage()}
        for key in ('run_id','error_code'):
            if hasattr(record,key): data[key]=getattr(record,key)
        return json.dumps(data)


def configure_logging():
    logger=logging.getLogger('refract')
    if not logger.handlers:
        handler=logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate=False
