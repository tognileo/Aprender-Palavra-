# ONDE LIGA TUDO E INICIA O SERVIDOR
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

# 1º: as rotas da API
app.include_router(autenticacao.router)
app.include_router(estudo.router)

# 2º (sempre no FINAL): as telas do site.
# Se isto vier antes das rotas, a API responde 404 "Not Found".
PASTA_FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=PASTA_FRONTEND), name="frontend")
