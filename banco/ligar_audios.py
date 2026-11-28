"""
Preenche a coluna audio das expressões com o caminho do MP3 de cada uma.
Só liga as frases cujo arquivo existe em frontend/audio/.

Como rodar (na raiz do projeto, com o Python da venv do SITE):
    .\\venv\\Scripts\\python.exe -m banco.ligar_audios

Pode rodar várias vezes sem problema.
"""
import hashlib
from pathlib import Path

from backend.banco_de_dados import SessionLocal
from backend.modelos import Expressao

PASTA = Path(__file__).resolve().parent.parent / "frontend" / "audio"


def nome_do_arquivo(ingles):
    """Tem que ser a mesma regra do gerar_audios.py."""
    codigo = hashlib.sha1(ingles.strip().encode("utf-8")).hexdigest()[:16]
    return codigo + ".mp3"


def ligar(db):
    """Devolve (atualizadas, já certas, lista das frases sem arquivo)."""
    atualizadas = 0
    ja_certas = 0
    sem_arquivo = []

    for expressao in db.query(Expressao).all():
        nome = nome_do_arquivo(expressao.ingles)
        if not (PASTA / nome).is_file():
            sem_arquivo.append(expressao.ingles)
            continue

        caminho = "audio/" + nome  # caminho visto a partir da pasta frontend
        if expressao.audio == caminho:
            ja_certas += 1
        else:
            expressao.audio = caminho
            atualizadas += 1

    return atualizadas, ja_certas, sem_arquivo


def main():
    db = SessionLocal()
    try:
        atualizadas, ja_certas, sem_arquivo = ligar(db)
        db.commit()  # grava tudo de uma vez
    except Exception:
        db.rollback()  # se algo der errado, não grava nada
        raise
    finally:
        db.close()

    for frase in sem_arquivo:
        print("Sem arquivo de áudio:", frase)

    print(f"Atualizadas: {atualizadas}")
    print(f"Já estavam certas: {ja_certas}")
    print(f"Sem arquivo: {len(sem_arquivo)}")


if __name__ == "__main__":
    main()
