// jogo.js: o minigame de alternativas
// O jogo não muda nada no banco: ele só lê as expressões do grupo.

exigirLogin();

const areaMensagem = document.getElementById("mensagem");
const etiquetaJogo = document.getElementById("etiqueta-jogo");
const areaJogo = document.getElementById("area-jogo");
const rotuloPergunta = document.getElementById("rotulo-pergunta");
const textoPergunta = document.getElementById("texto-pergunta");
const pronunciaPergunta = document.getElementById("pronuncia-pergunta");
const botaoAudio = document.getElementById("botao-audio");
const areaAlternativas = document.getElementById("alternativas");
const rodape = document.getElementById("rodape");
const retorno = document.getElementById("retorno");
const botaoProxima = document.getElementById("botao-proxima");

document.getElementById("saudacao").textContent = "Olá, " + pegarNome();
document.getElementById("botao-sair").addEventListener("click", sair);

// Lê o grupo e a direção no endereço (jogo.html?grupo=3&direcao=en-pt)
// grupo=todos é o modo global
const parametros = new URLSearchParams(window.location.search);
const modoGlobal = parametros.get("grupo") === "todos";
const grupoId = Number(parametros.get("grupo"));
const inglesParaPortugues = parametros.get("direcao") !== "pt-en";

// Qual campo aparece na pergunta e qual aparece nas alternativas
const campoPergunta = inglesParaPortugues ? "ingles" : "portugues";
const campoResposta = inglesParaPortugues ? "portugues" : "ingles";

let expressoes = [];  // todas as do jogo (memorizadas ou não)
let fila = [];        // as que ainda não foram perguntadas nesta rodada
let atual = null;     // a expressão da pergunta que está na tela

// Devolve uma cópia da lista em ordem sorteada
function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Ignora maiúsculas e pontuação: "Thank you." e "thank you" são iguais
function simplificar(texto) {
  return texto.toLowerCase().replace(/[.,!?;:]/g, "").trim();
}

// A certa + até 3 erradas, sem textos repetidos
function montarAlternativas(certa) {
  const usados = new Set([simplificar(certa[campoResposta])]);
  const erradas = [];

  // Primeiro tenta erradas do mesmo grupo da certa (assuntos parecidos).
  // Só se faltar, usa as de outros grupos (acontece apenas no modo global)
  const doMesmoGrupo = expressoes.filter((e) => e.grupoId === certa.grupoId);
  const deOutros = expressoes.filter((e) => e.grupoId !== certa.grupoId);

  for (const outra of [...embaralhar(doMesmoGrupo), ...embaralhar(deOutros)]) {
    if (erradas.length === 3) break;
    // Mesma pergunta em outra linha seria uma segunda resposta certa
    if (simplificar(outra[campoPergunta]) === simplificar(certa[campoPergunta])) continue;
    if (usados.has(simplificar(outra[campoResposta]))) continue;
    usados.add(simplificar(outra[campoResposta]));
    erradas.push(outra);
  }

  return embaralhar([certa, ...erradas]);
}

function mostrarPergunta() {
  // Quando todas já foram perguntadas, sorteia uma nova rodada
  if (fila.length === 0) {
    fila = embaralhar(expressoes);
    // Não repete a última pergunta logo no começo da rodada nova
    if (atual && fila.length > 1 && fila[fila.length - 1].id === atual.id) {
      fila.unshift(fila.pop());
    }
  }
  atual = fila.pop(); // pega a última da fila

  rotuloPergunta.textContent = inglesParaPortugues ? "O QUE SIGNIFICA?" : "COMO SE DIZ EM INGLÊS?";
  textoPergunta.textContent = atual[campoPergunta];

  // Pronúncia e áudio só no inglês para português:
  // na outra direção eles entregariam a resposta
  pronunciaPergunta.textContent = inglesParaPortugues ? atual.pronuncia : "";
  botaoAudio.hidden = !(inglesParaPortugues && atual.audio);

  rodape.hidden = true;
  areaAlternativas.innerHTML = "";

  montarAlternativas(atual).forEach((opcao, indice) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "alternativa";

    const letra = document.createElement("span");
    letra.className = "alternativa-letra";
    letra.textContent = "ABCD"[indice];

    const texto = document.createElement("span");
    texto.className = "alternativa-texto";
    texto.textContent = opcao[campoResposta];

    const marca = document.createElement("span");
    marca.className = "alternativa-marca";

    botao.append(letra, texto, marca);
    botao.dataset.id = opcao.id;
    botao.addEventListener("click", () => responder(botao));
    areaAlternativas.appendChild(botao);
  });
}

function responder(escolhido) {
  const acertou = Number(escolhido.dataset.id) === atual.id;

  areaAlternativas.querySelectorAll(".alternativa").forEach((botao) => {
    botao.disabled = true; // só vale a primeira resposta

    if (Number(botao.dataset.id) === atual.id) {
      botao.classList.add("certa");
      botao.querySelector(".alternativa-marca").textContent = "Resposta certa";
    } else if (botao === escolhido) {
      botao.classList.add("errada");
      botao.querySelector(".alternativa-marca").textContent = "Sua resposta";
    }
  });

  retorno.textContent = acertou ? "Muito bem! Você acertou." : "Quase! Veja a resposta certa acima.";
  rodape.hidden = false;
}

// Busca as expressões dos grupos pedidos e junta tudo numa lista só.
// Cada uma fica marcada com o grupo de onde veio.
async function buscarExpressoes(grupos) {
  const respostas = await Promise.all(
    grupos.map((grupo) => chamarApi("/grupos/" + grupo.id + "/expressoes"))
  );

  // Se um grupo falhar, não começa o jogo pela metade
  const comErro = respostas.find((resposta) => !resposta.ok);
  if (comErro) {
    return { erro: mensagemDeErro(comErro) };
  }

  const todas = respostas.flatMap((resposta, i) =>
    resposta.dados.map((e) => ({ ...e, grupoId: grupos[i].id }))
  );
  return { todas: todas };
}

async function iniciar() {
  const respostaGrupos = await chamarApi("/grupos");

  if (!respostaGrupos.ok) {
    etiquetaJogo.textContent = "Jogo";
    areaMensagem.textContent = mensagemDeErro(respostaGrupos);
    return;
  }

  // A API só devolve o Básico e os grupos do nicho da pessoa
  let gruposDoJogo = respostaGrupos.dados;
  let titulo = "Todos os grupos";

  if (!modoGlobal) {
    const posicao = gruposDoJogo.findIndex((grupo) => grupo.id === grupoId);
    if (posicao === -1) {
      window.location.href = "minigames.html";
      return;
    }
    gruposDoJogo = [gruposDoJogo[posicao]];
    titulo = "Grupo " + (posicao + 1);
  }

  const direcao = inglesParaPortugues ? "Inglês para português" : "Português para inglês";
  etiquetaJogo.textContent = titulo + " · " + direcao;

  const resultado = await buscarExpressoes(gruposDoJogo);

  if (resultado.erro || resultado.todas.length === 0) {
    areaMensagem.textContent = resultado.erro || "Não há expressões para jogar.";
    return;
  }

  expressoes = resultado.todas;
  areaJogo.hidden = false;
  mostrarPergunta();
}

botaoProxima.addEventListener("click", mostrarPergunta);
botaoAudio.addEventListener("click", () => new Audio(atual.audio).play());

iniciar();
