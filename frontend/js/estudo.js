// estudo.js: tela de estudo (grupos, abas e expressões)

exigirLogin();

const setaVoltar = document.getElementById("seta-voltar");
const setaAvancar = document.getElementById("seta-avancar");
const numeroGrupo = document.getElementById("numero-grupo");
const nomeGrupo = document.getElementById("nome-grupo");
const abaEstudar = document.getElementById("aba-estudar");
const abaMemorizadas = document.getElementById("aba-memorizadas");
const areaMensagem = document.getElementById("mensagem");
const lista = document.getElementById("lista");
const listaGrupos = document.getElementById("lista-grupos");
const botaoMemorizarTudo = document.getElementById("botao-memorizar-tudo");
const botaoEsquecerTudo = document.getElementById("botao-esquecer-tudo");

// Desenho do "visto" (✓) usado nos grupos concluídos
const ICONE_VISTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

let grupos = [];            // Básico + grupos do nicho, já na ordem
let posicao = 0;            // qual grupo está na tela (0 = Básico)
let expressoes = [];        // expressões do grupo atual
let mostrarMemorizadas = false;  // qual aba está aberta
let carregando = false;     // true enquanto busca as expressões de um grupo
let salvandoUma = 0;        // quantas expressões soltas ainda estão sendo salvas
let salvandoTudo = false;   // true enquanto salva o grupo inteiro

document.getElementById("saudacao").textContent = "Olá, " + pegarNome();
document.getElementById("botao-sair").addEventListener("click", sair);

// Cria um elemento com uma classe e um texto.
// textContent mostra o texto como texto, nunca como código HTML.
function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  elemento.className = classe;
  if (texto) {
    elemento.textContent = texto;
  }
  return elemento;
}

// ---------- Desenhar a tela ----------

// Cada botão aparece só na aba dele
// e só fica ativo quando tem o que fazer
function atualizarAcoesGrupo() {
  botaoMemorizarTudo.hidden = mostrarMemorizadas;
  botaoEsquecerTudo.hidden = !mostrarMemorizadas;

  const ocupado = carregando || salvandoTudo || salvandoUma > 0;
  botaoMemorizarTudo.disabled = ocupado || !expressoes.some((e) => !e.memorizada);
  botaoEsquecerTudo.disabled = ocupado || !expressoes.some((e) => e.memorizada);
}

// A lista da esquerda, com todos os grupos
function desenharGrupos() {
  listaGrupos.innerHTML = "";

  grupos.forEach((grupo, indice) => {
    const botao = criar("button", "item-grupo");
    botao.type = "button";
    botao.classList.toggle("atual", indice === posicao);
    botao.classList.toggle("concluido", grupo.completo);
    botao.disabled = carregando || salvandoTudo;
    if (indice === posicao) {
      botao.setAttribute("aria-current", "true");
    }

    // Grupo concluído mostra o "visto" no lugar do número
    const numero = criar("span", "numero", String(indice + 1));
    if (grupo.completo) {
      numero.innerHTML = ICONE_VISTO;
      botao.setAttribute("aria-label", grupo.nome + " (concluído)");
    }

    botao.append(numero, criar("span", "nome", grupo.nome));
    botao.addEventListener("click", () => abrirGrupo(indice));

    const item = document.createElement("li");
    item.appendChild(botao);
    listaGrupos.appendChild(item);
  });
}

// Caixa que aparece em "Para estudar" quando não sobrou nenhuma expressão
function criarAvisoGrupoCompleto() {
  const caixa = criar("div", "grupo-completo");

  const icone = criar("div", "icone");
  icone.innerHTML = ICONE_VISTO;

  caixa.append(
    icone,
    criar("h2", "", "Você memorizou todo este grupo"),
    criar("p", "", "Todas as expressões estão em “Já memorizadas”. Escolha o próximo grupo na lista.")
  );
  return caixa;
}

function desenharLista() {
  atualizarAcoesGrupo();
  abaEstudar.classList.toggle("ativa", !mostrarMemorizadas);
  abaMemorizadas.classList.toggle("ativa", mostrarMemorizadas);
  lista.innerHTML = "";

  // Enquanto carrega (ou se deu erro), não há o que mostrar
  if (carregando || expressoes.length === 0) {
    return;
  }

  const visiveis = expressoes.filter((e) => e.memorizada === mostrarMemorizadas);

  if (visiveis.length === 0) {
    lista.appendChild(
      mostrarMemorizadas
        ? criar("p", "lista-vazia", "Nenhuma expressão memorizada neste grupo.")
        : criarAvisoGrupoCompleto()
    );
    return;
  }

  visiveis.forEach((expressao) => lista.appendChild(criarCartao(expressao)));
}

function criarCartao(expressao) {
  const cartao = criar("article", "expressao");

  const textos = criar("div", "expressao-textos");
  textos.appendChild(criar("h2", "", expressao.ingles));
  textos.appendChild(criar("p", "expressao-pronuncia", expressao.pronuncia));
  textos.appendChild(criar("p", "expressao-portugues", expressao.portugues));
  cartao.appendChild(textos);

  // O botão de áudio só aparece se a expressão tiver áudio
  if (expressao.audio) {
    const botaoAudio = criar("button", "botao-audio", "🔊");
    botaoAudio.type = "button";
    botaoAudio.setAttribute("aria-label", "Ouvir");
    botaoAudio.addEventListener("click", () => new Audio(expressao.audio).play());
    cartao.appendChild(botaoAudio);
  }

  const texto = expressao.memorizada ? "Voltar para estudar" : "✓  Já memorizei";
  const botaoMover = criar("button", "botao-contorno", texto);
  botaoMover.type = "button";
  botaoMover.addEventListener("click", () => mover(expressao, botaoMover));
  cartao.appendChild(botaoMover);

  return cartao;
}

// ---------- Falar com a API ----------

// Move a expressão para a outra aba e salva no banco
async function mover(expressao, botao) {
  areaMensagem.textContent = "";
  botao.disabled = true;

  // Guarda o grupo do clique: a pessoa pode trocar de grupo enquanto salva
  const grupo = grupos[posicao];
  const expressoesDoGrupo = expressoes;

  // Bloqueia os botões do grupo até esta expressão ser salva
  salvandoUma++;
  atualizarAcoesGrupo();

  const metodo = expressao.memorizada ? "DELETE" : "POST";
  const resposta = await chamarApi("/expressoes/" + expressao.id + "/memorizar", metodo);
  salvandoUma--;

  if (!resposta.ok) {
    botao.disabled = false;
    atualizarAcoesGrupo();
    areaMensagem.textContent = mensagemDeErro(resposta);
    return;
  }

  expressao.memorizada = !expressao.memorizada;

  // Risca (ou tira o risco) do grupo na mesma hora
  grupo.completo = expressoesDoGrupo.every((e) => e.memorizada);
  desenharGrupos();
  desenharLista();
}

// Trava a tela enquanto salva o grupo inteiro, para nada mudar no meio
function travarTela(travar) {
  salvandoTudo = travar;
  lista.inert = travar;
  abaEstudar.disabled = travar;
  abaMemorizadas.disabled = travar;
  setaVoltar.disabled = travar || posicao === 0;
  setaAvancar.disabled = travar || posicao === grupos.length - 1;
  desenharGrupos();
  atualizarAcoesGrupo();
}

// "Já memorizei tudo" (memorizar = true) e "Esqueci tudo" (memorizar = false)
async function moverTudo(memorizar) {
  const grupo = grupos[posicao];
  areaMensagem.textContent = "";
  travarTela(true);

  const metodo = memorizar ? "POST" : "DELETE";
  const resposta = await chamarApi("/grupos/" + grupo.id + "/memorizar", metodo);

  if (resposta.ok) {
    expressoes.forEach((e) => (e.memorizada = memorizar));
    grupo.completo = memorizar;
  } else {
    areaMensagem.textContent = mensagemDeErro(resposta);
  }

  travarTela(false);
  desenharLista();
}

async function abrirGrupo(novaPosicao) {
  posicao = novaPosicao;
  const grupo = grupos[posicao];

  // Limpa o grupo anterior e bloqueia as setas e a lista enquanto carrega
  // (evita misturar dois grupos)
  carregando = true;
  expressoes = [];
  setaVoltar.disabled = true;
  setaAvancar.disabled = true;
  desenharGrupos();
  atualizarAcoesGrupo();

  numeroGrupo.textContent = "GRUPO " + (posicao + 1);
  nomeGrupo.textContent = grupo.nome;
  areaMensagem.textContent = "";
  lista.innerHTML = "";

  const resposta = await chamarApi("/grupos/" + grupo.id + "/expressoes");
  carregando = false;

  // Nas pontas, a seta continua desativada
  setaVoltar.disabled = posicao === 0;
  setaAvancar.disabled = posicao === grupos.length - 1;

  if (!resposta.ok) {
    areaMensagem.textContent = mensagemDeErro(resposta);
    desenharGrupos();
    return;
  }

  expressoes = resposta.dados;
  if (expressoes.length > 0) {
    grupo.completo = expressoes.every((e) => e.memorizada);
  }
  desenharGrupos();
  desenharLista();
}

async function iniciar() {
  const resposta = await chamarApi("/grupos");

  if (!resposta.ok || resposta.dados.length === 0) {
    nomeGrupo.textContent = "Não foi possível carregar";
    areaMensagem.textContent = resposta.ok ? "Nenhum grupo encontrado." : mensagemDeErro(resposta);
    return;
  }

  grupos = resposta.dados;
  abrirGrupo(0); // sempre começa no Básico
}

botaoMemorizarTudo.addEventListener("click", () => moverTudo(true));

// "Esqueci tudo" pede confirmação, porque não dá para desfazer
botaoEsquecerTudo.addEventListener("click", () => {
  const confirmou = window.confirm(
    "Mover todas as frases do grupo “" + grupos[posicao].nome + "” de volta para “Para estudar”?\n\n" +
    "Não dá para desfazer."
  );
  if (confirmou) {
    moverTudo(false);
  }
});

setaVoltar.addEventListener("click", () => abrirGrupo(posicao - 1));
setaAvancar.addEventListener("click", () => abrirGrupo(posicao + 1));

abaEstudar.addEventListener("click", () => {
  mostrarMemorizadas = false;
  desenharLista();
});
abaMemorizadas.addEventListener("click", () => {
  mostrarMemorizadas = true;
  desenharLista();
});

iniciar();
