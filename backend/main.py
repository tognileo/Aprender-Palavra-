# ONDE LIGA TUDO E INICIA O SERVIDOR
import os
import sys
from pathlib import Path

# Põe a pasta raiz do projeto no caminho do Python. Assim o "from backend..." funciona
# em qualquer jeito de rodar (botão Play do VS Code, de dentro da pasta, ou com -m).
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.rotas import autenticacao, estudo

app = FastAPI(title="Inglês Express")

# Usado quando as telas rodam na porta 5500 (outro endereço que o da API).
# Publicado, o FastAPI entrega telas e API juntas, e não precisa de CORS.
ORIGENS_PERMITIDAS = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGENS_PERMITIDAS,
    allow_methods=["*"],
    allow_headers=["*"],  # inclui o cabeçalho Authorization do token
)

# ---------- Prefixo do endereço (só no servidor) ----------
# No Alwaysdata o site fica em /ingles-express e o pedido chega com esse
# prefixo. Este trecho o remove antes de procurar a rota.
# No computador a variável PREFIXO_URL não existe, então nada muda.
PREFIXO_URL = os.getenv("PREFIXO_URL", "").rstrip("/")


class RemoverPrefixo:
    def __init__(self, app, prefixo):
        self.app = app
        self.prefixo = prefixo

    async def __call__(self, scope, receive, send):
        if self.prefixo and scope["type"] in ("http", "websocket"):
            caminho = scope["path"]
            if caminho == self.prefixo or caminho.startswith(self.prefixo + "/"):
                scope = dict(scope)
                scope["path"] = caminho[len(self.prefixo):] or "/"
                bruto = scope.get("raw_path")
                if bruto and bruto.startswith(self.prefixo.encode()):
                    scope["raw_path"] = bruto[len(self.prefixo):] or b"/"
        await self.app(scope, receive, send)


if PREFIXO_URL:
    app.add_middleware(RemoverPrefixo, prefixo=PREFIXO_URL)

# 1º: as rotas da API
app.include_router(autenticacao.router)
app.include_router(estudo.router)

# 2º (sempre no FINAL): as telas do site.
# Se isto vier antes das rotas, a API responde 404 "Not Found".
PASTA_FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=PASTA_FRONTEND), name="frontend")