"""
Gera um MP3 em inglês para cada frase do banco/expressoes.csv.
Os arquivos vão para frontend/audio/. Não mexe no banco de dados.

Como rodar (na raiz do projeto, com o Python da venv_audio):
    .\\venv_audio\\Scripts\\python.exe banco\\gerar_audios.py

Pode rodar de novo: os áudios que já existem são pulados.
"""
import csv
import hashlib
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

VOZ = "af_heart"

RAIZ = Path(__file__).resolve().parent.parent
CAMINHO_CSV = RAIZ / "banco" / "expressoes.csv"
PASTA = RAIZ / "frontend" / "audio"


def nome_do_arquivo(ingles):
    """O nome vem do texto em inglês: a mesma frase usa sempre o mesmo arquivo."""
    codigo = hashlib.sha1(ingles.strip().encode("utf-8")).hexdigest()[:16]
    return codigo + ".mp3"


def main():
    with open(CAMINHO_CSV, encoding="utf-8-sig", newline="") as arquivo:
        # dict.fromkeys tira as frases repetidas e mantém a ordem
        frases = list(dict.fromkeys(l["ingles"].strip() for l in csv.DictReader(arquivo)))

    PASTA.mkdir(parents=True, exist_ok=True)
    pipeline = KPipeline(lang_code="a")  # 'a' = inglês americano

    criados = 0
    pulados = 0
    falhas = []

    for numero, frase in enumerate(frases, start=1):
        destino = PASTA / nome_do_arquivo(frase)
        if destino.exists():
            pulados += 1
            continue

        try:
            pedacos = [np.asarray(audio) for _, _, audio in pipeline(frase, voice=VOZ)]
            # Grava num arquivo temporário e só depois dá o nome final.
            # Assim, se o script for interrompido, não fica MP3 pela metade.
            temporario = destino.with_suffix(".tmp")
            sf.write(temporario, np.concatenate(pedacos), 24000, format="MP3")
            temporario.replace(destino)
            criados += 1
            print(f"{numero}/{len(frases)}  {frase}")
        except Exception as erro:
            falhas.append(frase)
            print(f"ERRO em: {frase} ({erro})")

    print()
    print(f"Frases diferentes: {len(frases)}")
    print(f"Áudios criados: {criados}")
    print(f"Já existiam (pulados): {pulados}")
    print(f"Falhas: {len(falhas)}")


if __name__ == "__main__":
    main()
