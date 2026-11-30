// =========================================================================
// GERENCIAMENTO DE MEMÓRIA LOCAL (SIMULAÇÃO DE BANCO DE DADOS NO NAVEGADOR)
// =========================================================================
// Como o projeto não usa servidor externo, criamos funções seguras para salvar
// e ler dados no localStorage do navegador (com fallback em memória caso o
// navegador bloqueie o armazenamento em arquivos abertos localmente via file://).
const memoryStorage = {};

function saveData(key, value) {
  const serialized = JSON.stringify(value);
  memoryStorage[key] = serialized;
  try {
    localStorage.setItem(key, serialized);
  } catch (err) {
    // Ignora caso o navegador restrinja localStorage em modo local
  }
}

function loadData(key) {
  try {
    const item = localStorage.getItem(key);
    if (item) return JSON.parse(item);
  } catch (err) {
    // Segue para o fallback em memória
  }
  return memoryStorage[key] ? JSON.parse(memoryStorage[key]) : null;
}

function removeData(key) {
  delete memoryStorage[key];
  try {
    localStorage.removeItem(key);
  } catch (err) {
    // Ignora erro se bloqueado
  }
}

// Recupera o usuário logado atualmente (se houver)
let currentUser = loadData('solmar_user');

// =========================================================================
// ATUALIZAÇÃO DO CABEÇALHO CONFORME ESTADO DE LOGIN
// =========================================================================
function updateNavbar() {
  const greeting = document.getElementById('user-greeting');
  const authBtn = document.getElementById('nav-auth-btn');
  const logoutBtn = document.getElementById('nav-logout-btn');

  if (currentUser && currentUser.name) {
    // Extrai apenas o primeiro nome do usuário para exibir na saudação
    const firstName = currentUser.name.trim().split(' ');
    greeting.textContent = `Olá, ${firstName}!`;
    greeting.style.display = 'inline-block';
    authBtn.style.display = 'none';
    logoutBtn.style.display = 'inline-flex';
  } else {
    // Estado deslogado: mostra o botão "Entrar / Cadastrar"
    greeting.style.display = 'none';
    authBtn.style.display = 'inline-flex';
    logoutBtn.style.display = 'none';
  }
}

// =========================================================================
// CONTROLE DE NAVEGAÇÃO ENTRE TELAS
// =========================================================================
function showScreen(screenId) {
  // Remove a classe "active" de todas as telas para escondê-las
  document.querySelectorAll('.screen').forEach((screen) => {
    screen.classList.remove('active');
  });

  // Adiciona a classe "active" apenas na tela desejada
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
  }

  // Rola suavemente para o topo da página
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 
// ALTERNÂNCIA ENTRE AS ABAS "LOGIN" E "CRIAR CADASTRO"
// 
function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');

  // Limpa alertas anteriores ao trocar de aba
  hideAlert('auth-alert');

  if (tab === 'login') {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  } else {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
  }
}

// 
// PROCESSAMENTO DO FORMULÁRIO DE CADASTRO
// 
function handleRegister(e) {
  // Impede que o navegador recarregue a página ao enviar o formulário
  e.preventDefault();

  // Captura os valores digitados pelo usuário nos campos
  const user = {
    name: document.getElementById('reg-name').value.trim(),
    phone: document.getElementById('reg-phone').value.trim(),
    cpf: document.getElementById('reg-cpf').value.trim(),
    email: document.getElementById('reg-email').value.trim(),
    password: document.getElementById('reg-password').value
  };

  // Salva o cadastro e já inicia a sessão automaticamente
  saveData('solmar_registered', user);
  saveData('solmar_user', user);
  currentUser = user;
  updateNavbar();

  // Mostra mensagem de confirmação e redireciona para a tela inicial após 1,2 segundos
  showAlert('auth-alert', 'Cadastro realizado com sucesso! Redirecionando para a página inicial...', 'success');
  setTimeout(() => {
    hideAlert('auth-alert');
    showScreen('home-screen');
  }, 1200);
}

// 
// PROCESSAMENTO DO FORMULÁRIO DE LOGIN
// 
function handleLogin(e) {
  e.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const saved = loadData('solmar_registered');

  // Se o e-mail já foi cadastrado antes, recupera os dados completos;
  // caso contrário, cria uma sessão rápida usando o prefixo do e-mail como nome.
  const user = saved && saved.email === email
    ? saved
    : { name: email.split('@'), email: email, phone: '' };

  saveData('solmar_user', user);
  currentUser = user;
  updateNavbar();

  showAlert('auth-alert', 'Login efetuado! Bem-vindo(a) de volta.', 'success');
  setTimeout(() => {
    hideAlert('auth-alert');
    showScreen('home-screen');
  }, 1000);
}

// 
// ENCERRAMENTO DE SESSÃO (LOGOUT)
// 
function logout() {
  removeData('solmar_user');
  currentUser = null;
  updateNavbar();
  showScreen('home-screen');
}

// 
// ABERTURA DO FORMULÁRIO DE INSCRIÇÃO NA VIAGEM
// 
function openBookingForm(priceValue) {
  // Se o usuário clicou em um cartão específico (ex: Ubatuba), pré-seleciona o pacote
  if (priceValue) {
    document.getElementById('book-package').value = String(priceValue);
  }

  // Se o usuário estiver logado, preenche nome e WhatsApp automaticamente
  if (currentUser) {
    document.getElementById('book-name').value = currentUser.name || '';
    document.getElementById('book-phone').value = currentUser.phone || '';
  }

  hideAlert('booking-alert');
  updateTotal();
  showScreen('booking-screen');
}

// =========================================================================
// CÁLCULO DINÂMICO DO VALOR TOTAL DA VIAGEM
// =========================================================================
function updateTotal() {
  // Lê o preço unitário do destino escolhido, quantidade de pessoas e forma de pagamento
  const unitPrice = parseFloat(document.getElementById('book-package').value) || 0;
  const guests = Math.max(1, parseInt(document.getElementById('book-guests').value, 10) || 1);
  const payment = document.getElementById('book-payment').value;

  let total = unitPrice * guests;
  let paymentLabel = 'Cartão de Crédito (até 10x sem juros)';

  // Aplica 5% de desconto se a forma de pagamento selecionada for PIX
  if (payment === 'pix') {
    total = total * 0.95;
    paymentLabel = 'PIX (5% de desconto aplicado)';
  } else if (payment === 'boleto') {
    paymentLabel = 'Boleto Bancário';
  }

  // Formata o número para moeda brasileira (Ex: R$ 559,55)
  const formatted = total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Atualiza o texto do quadro de resumo na tela
  document.getElementById('summary-detail').textContent =
    `${guests} ${guests > 1 ? 'passageiros' : 'passageiro'} • ${paymentLabel}`;
  document.getElementById('summary-total').textContent = `Total: ${formatted}`;
}

// 
// ENVIO DA INSCRIÇÃO NA VIAGEM
// 
function handleBooking(e) {
  e.preventDefault();

  const pkgSelect = document.getElementById('book-package');
  // Pega apenas o nome do destino antes do travessão "—"
  const pkgText = pkgSelect.options[pkgSelect.selectedIndex].text.split('—').trim();
  const name = document.getElementById('book-name').value.trim();
  const total = document.getElementById('summary-total').textContent;

  // Exibe mensagem de sucesso com os detalhes da reserva
  showAlert(
    'booking-alert',
    `🎉 Parabéns, ${name}! Sua pré-reserva para ${pkgText} (${total}) foi registrada com sucesso. Enviamos o voucher e link de pagamento para o seu WhatsApp.`,
    'success'
  );

  // Limpa os campos do formulário e recalcula o resumo padrão
  document.getElementById('booking-form').reset();
  updateTotal();
}

// 
// FUNÇÕES AUXILIARES PARA EXIBIR E OCULTAR ALERTAS NA TELA
// 
function showAlert(id, message, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type}`;
  el.style.display = 'block';
}

function hideAlert(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = 'none';
}

// =========================================================================
// INICIALIZAÇÃO DO SISTEMA QUANDO O HTML TERMINA DE CARREGAR
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Eventos do cabeçalho superior
  document.getElementById('logo-home').addEventListener('click', () => showScreen('home-screen'));
  document.getElementById('nav-home-btn').addEventListener('click', () => showScreen('home-screen'));
  document.getElementById('nav-auth-btn').addEventListener('click', () => showScreen('auth-screen'));
  document.getElementById('nav-logout-btn').addEventListener('click', logout);

  // Evento do botão principal do banner de boas-vindas
  document.getElementById('hero-book-btn').addEventListener('click', () => openBookingForm());

  // Eventos dos botões "Inscrever-se" de cada cartão de pacote
  document.querySelectorAll('.btn-book-pkg').forEach((btn) => {
    btn.addEventListener('click', () => {
      const price = btn.getAttribute('data-price');
      openBookingForm(price);
    });
  });

  // Eventos das abas e formulários de Login / Cadastro
  document.getElementById('tab-login').addEventListener('click', () => switchAuthTab('login'));
  document.getElementById('tab-register').addEventListener('click', () => switchAuthTab('register'));
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('register-form').addEventListener('submit', handleRegister);

  // Eventos do formulário de inscrição na viagem e recálculo automático
  document.getElementById('book-package').addEventListener('change', updateTotal);
  document.getElementById('book-guests').addEventListener('input', updateTotal);
  document.getElementById('book-guests').addEventListener('change', updateTotal);
  document.getElementById('book-payment').addEventListener('change', updateTotal);
  document.getElementById('btn-back-home').addEventListener('click', () => showScreen('home-screen'));
  document.getElementById('booking-form').addEventListener('submit', handleBooking);

  // Sincroniza a barra superior e o resumo de valores na abertura da página
  updateNavbar();
  updateTotal();
});
