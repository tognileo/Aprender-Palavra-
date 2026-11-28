"""Gera amostras para escolher a voz do site.
Rodar com o Python da venv_audio, na raiz do projeto."""
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

VOZES = ["af_heart", "af_bella", "am_michael", "am_fenrir", "am_puck"]

FRASES = [
    "Thank you.",
    "Excuse me. Can you repeat that?",
    "This win means a lot to me.",
]

PASTA = Path(__file__).resolve().parent.parent / "amostras_audio"
PASTA.mkdir(exist_ok=True)

# 'a' = inglês americano
pipeline = KPipeline(lang_code="a")

for voz in VOZES:
    pedacos = []
    for frase in FRASES:
        for _, _, audio in pipeline(frase, voice=voz):
            pedacos.append(np.asarray(audio))
        pedacos.append(np.zeros(16000))  # pausa curta entre as frases

    # O Kokoro gera o áudio em 24000 Hz
    sf.write(PASTA / f"{voz}.wav", np.concatenate(pedacos), 24000)
    print("Criado:", voz)

print("Pronto! Abra a pasta amostras_audio.")