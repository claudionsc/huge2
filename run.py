import os

import uvicorn

from app.core.config import get_settings

settings = get_settings()

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.app_host,
        port=int(os.environ.get("PORT", settings.app_port)),
        reload=settings.debug,
    )