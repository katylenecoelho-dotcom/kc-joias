
import { supabase } from './supabase.js'
import './style.css'

let products = []
let categories = []
let cart = []
let selectedCategory = 'Todos'
let searchTerm = ''
let freteConsultado = null

const CHAVE_SACOLA = 'kc-sacola'
const CHAVE_ULTIMO_PEDIDO = 'kc-ultimo-pedido'

const $ = selector => document.querySelector(selector)

const money = value => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[char])

// REGRAS COMERCIAIS
function obterQuantidadeTotal() {
  return cart.reduce((total, item) => total + Number(item.quantity || 0), 0)
}

function obterPercentualDesconto(quantidade) {
  if (quantidade >= 7) return 15
  if (quantidade >= 5) return 10
  if (quantidade >= 3) return 5
  return 0
}

function calcularBeneficios(subtotal, quantidade, cidade = '', estado = '') {
  const percentual = obterPercentualDesconto(quantidade)
  const desconto = Math.round(subtotal * percentual) / 100
  const freteOriginal = calcularFrete(cidade, estado)

  const freteGratis = subtotal >= 500
  const frete = freteGratis
    ? 0
    : freteOriginal

  const total = subtotal - desconto + (frete ?? 0)

  return {
    quantidade,
    percentual,
    desconto,
    freteGratis,
    freteOriginal,
    frete,
    total
  }
}

function mensagemProximoBeneficio(quantidade, subtotal) {
  const mensagens = []

  if (quantidade < 3) {
    mensagens.push(
      `Adicione mais ${3 - quantidade} peça(s) para ganhar 5% de desconto.`
    )
  } else if (quantidade < 5) {
    mensagens.push(
      `Adicione mais ${5 - quantidade} peça(s) para ganhar 10% de desconto.`
    )
  } else if (quantidade < 7) {
    mensagens.push(
      `Adicione mais ${7 - quantidade} peça(s) para ganhar 15% de desconto.`
    )
  } else {
    mensagens.push('Você já conquistou nosso maior desconto: 15%!')
  }

  if (subtotal < 500) {
    mensagens.push(
      `Faltam ${money(500 - subtotal)} para conquistar frete grátis.`
    )
  } else {
    mensagens.push('Você conquistou frete grátis!')
  }

  return mensagens
}

// ESTRUTURA DA LOJA
$('#app').innerHTML = `
  <div class="announcement">KC JOIAS · SUA ESCOLHA, SEU ESTILO</div>

  <header class="header">
    <a href="#inicio" class="logo">KC<span>JOIAS</span></a>

    <nav class="main-nav">
      <a href="#inicio">Início</a>
      <a href="#colecao" data-category-link="Prata 925">Prata 925</a>
      <a href="#colecao" data-category-link="Semijoias">Semijoias</a>
      <a href="#colecao">Coleções</a>
    </nav>

    <div class="header-actions">
      <a href="#colecao" class="search-shortcut">Buscar</a>
      <button class="cart-button" id="cart-button">
        Sacola <span id="cart-count">0</span>
      </button>
    </div>
  </header>

  <main>
    <section class="hero" id="inicio">
      <div class="hero-image"></div>
      <div class="hero-content">
        <span class="eyebrow">KC JOIAS · SUA ESCOLHA, SEU ESTILO</span>
        <h1>Seu brilho.<br><em>Seu jeito.</em></h1>
        <p>
          Joias que combinam com você, com a sua rotina e com os momentos
          que merecem ser especiais.
        </p>
        <a href="#colecao" class="primary-button">Conheça nossas peças</a>
      </div>
    </section>

    <section class="benefits">
      <div><span>01</span><p>Peças selecionadas</p></div>
      <div><span>02</span><p>Atendimento próximo</p></div>
      <div><span>03</span><p>Compra com transparência</p></div>
    </section>

    <section class="categories-section">
      <div class="section-title">
        <span class="eyebrow">EXPLORE A KC</span>
        <h2>Encontre sua coleção</h2>
        <p>Escolha a sua favorita e descubra novas possibilidades.</p>
      </div>

      <div class="category-cards">
        <button class="category-card silver-card" data-category="Prata 925">
          <span>BELEZA ATEMPORAL</span>
          <strong>Prata 925</strong>
          <small>Explorar coleção →</small>
        </button>

        <button class="category-card semi-card" data-category="Semijoias">
          <span>DETALHES QUE ENCANTAM</span>
          <strong>Semijoias</strong>
          <small>Explorar coleção →</small>
        </button>
      </div>
    </section>

    <section class="products-section" id="colecao">
      <div class="section-title">
        <span class="eyebrow">ESCOLHAS ESPECIAIS</span>
        <h2>Descubra suas próximas favoritas</h2>
        <p>Peças para valorizar cada detalhe do seu estilo.</p>
      </div>

      <div class="category-tabs" id="category-tabs"></div>

      <div class="catalog-tools">
        <input id="search-input" type="search"
          placeholder="Buscar uma peça..." aria-label="Buscar produtos">
      </div>

      <div class="product-grid" id="product-grid">
        <p>Carregando nossas peças...</p>
      </div>

      <p class="empty-message" id="empty-message" hidden>
        Nenhuma peça encontrada. Tente outra busca.
      </p>
    </section>

    <section class="trust-section">
      <div>
        <span class="eyebrow">UMA EXPERIÊNCIA KC</span>
        <h2>Comprar bem também é se sentir segura.</h2>
        <p>
          Queremos que você escolha suas peças com tranquilidade,
          tenha informações claras e conte com nosso atendimento
          sempre que precisar.
        </p>
      </div>
      <div class="trust-points">
        <p>✓ Informações claras sobre os produtos</p>
        <p>✓ Atendimento para tirar suas dúvidas</p>
        <p>✓ Opções de entrega apresentadas antes da compra</p>
      </div>
    </section>

    <section class="instagram-section">
      <span class="eyebrow">ACOMPANHE A KC</span>
      <h2>Um pouco mais do nosso universo.</h2>
      <p>Novidades, inspirações e peças especiais.</p>
      <a href="https://www.instagram.com/usekcjoias/"
        target="_blank" rel="noopener noreferrer" class="outline-button">
        Conheça nosso Instagram
      </a>
    </section>
  </main>

  <footer class="footer">
    <a href="#inicio" class="logo">KC<span>JOIAS</span></a>
    <p>Beleza em cada detalhe.</p>
    <div class="footer-links">
      <a href="#colecao">Coleções</a>
      <a href="https://www.instagram.com/usekcjoias/"
        target="_blank" rel="noopener noreferrer">Instagram</a>
    </div>
    <small>© 2026 KC Joias. Todos os direitos reservados.</small>
  </footer>
`

// ESTILOS DAS JANELAS
const styles = document.createElement('style')

styles.textContent = `
  .kc-overlay {
    display: none;
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: rgba(25,25,25,.58);
    padding: 16px;
    align-items: center;
    justify-content: center;
    overflow-y: auto;
  }

  .kc-overlay.open { display: flex; }

  .kc-modal {
    position: relative;
    background: #FFFFFF;
    width: 100%;
    max-width: 760px;
    max-height: 92vh;
    overflow-y: auto;
    padding: 32px;
    border-radius: 8px;
    color: #393939;
  }

  .kc-close {
    position: absolute;
    top: 10px;
    right: 16px;
    border: 0;
    background: transparent;
    font-size: 30px;
    cursor: pointer;
    color: #393939;
  }

  .kc-primary {
    background: #B49A70;
    color: #FFFFFF;
    border: 1px solid #B49A70;
    padding: 13px 22px;
    cursor: pointer;
    border-radius: 3px;
    font: inherit;
    transition: background .2s ease, border-color .2s ease;
  }

  .kc-primary:hover:not(:disabled) {
    background: #9E845D;
    border-color: #9E845D;
  }

  .kc-primary:disabled {
    opacity: .55;
    cursor: not-allowed;
  }

  .kc-secondary {
    background: #FFFFFF;
    color: #393939;
    border: 1px solid #EBE9E5;
    padding: 11px 18px;
    cursor: pointer;
    border-radius: 3px;
    font: inherit;
  }

  .kc-secondary:hover { background: #F5F4F1; }

  .kc-modal input,
  .kc-modal textarea {
    width: 100%;
    padding: 12px;
    border: 1px solid #EBE9E5;
    border-radius: 3px;
    margin-top: 6px;
    font: inherit;
    box-sizing: border-box;
    color: #393939;
    background: #FFFFFF;
  }

  .kc-modal input:focus,
  .kc-modal textarea:focus {
    outline: none;
    border-color: #B49A70;
  }

  .kc-form-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }

  .kc-field { margin-bottom: 14px; }
  .kc-field.full { grid-column: 1 / -1; }
  .kc-field label { font-size: 13px; color: #85817C; }

  .kc-cart-item {
    display: grid;
    grid-template-columns: 76px 1fr auto;
    gap: 14px;
    align-items: center;
    padding: 14px 0;
    border-bottom: 1px solid #EBE9E5;
  }

  .kc-cart-item img {
    width: 76px;
    height: 76px;
    object-fit: cover;
    background: #F5F4F1;
  }

  .kc-cart-item h4 { margin: 0 0 6px; }
  .kc-cart-item p { margin: 4px 0; color: #85817C; font-size: 13px; }

  .kc-quantity {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 8px;
  }

  .kc-quantity button {
    width: 27px;
    height: 27px;
    border: 1px solid #EBE9E5;
    background: #FFFFFF;
    color: #393939;
    cursor: pointer;
  }

  .kc-quantity button:hover {
    background: #F5F4F1;
    border-color: #B49A70;
  }

  .kc-remove {
    border: 0;
    background: transparent;
    color: #85817C;
    cursor: pointer;
    font-size: 12px;
  }

  .kc-remove:hover { color: #393939; }

  .kc-total {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    font-size: 16px;
    border-top: 1px solid #EBE9E5;
    margin-top: 8px;
  }

  .kc-total.final {
    font-size: 20px;
    font-weight: 600;
    margin-top: 12px;
  }

  .kc-discount { color: #64734D; }

  .kc-product-layout {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    align-items: center;
  }

  .kc-product-layout img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    background: #F5F4F1;
  }

  .kc-product-layout h2 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 34px;
    font-weight: 500;
  }

  .kc-product-layout p {
    line-height: 1.7;
    color: #85817C;
  }

  .kc-product-price {
    display: block;
    font-size: 23px;
    margin: 20px 0;
    color: #B49A70;
  }

  .kc-status {
    padding: 12px;
    background: #FAFAF8;
    margin: 14px 0;
    line-height: 1.6;
    color: #393939;
    font-size: 14px;
  }

  .kc-promotion {
    padding: 14px;
    margin: 14px 0;
    background: #F5F4F1;
    border-left: 3px solid #B49A70;
    line-height: 1.7;
    font-size: 14px;
  }

  .kc-error {
    color: #9b3d32;
    padding: 10px 0;
  }

  .kc-shipping-box {
    border: 1px solid #EBE9E5;
    padding: 16px;
    margin: 18px 0;
    background: #FAFAF8;
  }

  .kc-shipping-box label {
    display: block;
    font-size: 13px;
    color: #85817C;
    margin-bottom: 7px;
  }

  .kc-shipping-row {
    display: flex;
    gap: 8px;
  }

  .kc-shipping-row input {
    margin: 0;
    min-width: 0;
  }

  .kc-shipping-row button { white-space: nowrap; }

  .kc-shipping-result {
    font-size: 14px;
    line-height: 1.5;
    margin: 12px 0 0;
  }

  @media(max-width:600px) {
    .kc-modal { padding: 42px 18px 22px; }
    .kc-form-grid,
    .kc-product-layout { grid-template-columns: 1fr; }
    .kc-cart-item { grid-template-columns: 62px 1fr; }
    .kc-cart-item > strong { grid-column: 2; }
    .kc-cart-item img { width: 62px; height: 62px; }
    .kc-shipping-row { flex-direction: column; }
    .kc-shipping-row button { width: 100%; }
  }
`

document.head.appendChild(styles)

// CRIAÇÃO DAS JANELAS
function criarOverlay(id, titulo) {
  const overlay = document.createElement('div')
  overlay.className = 'kc-overlay'
  overlay.id = id

  overlay.innerHTML = `
    <div class="kc-modal" role="dialog" aria-modal="true">
      <button class="kc-close" aria-label="Fechar">×</button>
      <h2>${titulo}</h2>
      <div class="kc-modal-body"></div>
    </div>
  `

  document.body.appendChild(overlay)

  overlay.querySelector('.kc-close').addEventListener('click', () => {
    fecharOverlay(overlay)
  })

  overlay.addEventListener('click', event => {
    if (event.target === overlay) fecharOverlay(overlay)
  })

  return overlay
}

const productModal = criarOverlay('product-modal', '')
const cartModal = criarOverlay('cart-modal', 'Minha sacola')
const checkoutModal = criarOverlay('checkout-modal', 'Finalizar pedido')

function abrirOverlay(overlay) {
  overlay.classList.add('open')
  document.body.style.overflow = 'hidden'
}

function fecharOverlay(overlay) {
  overlay.classList.remove('open')

  if (!document.querySelector('.kc-overlay.open')) {
    document.body.style.overflow = ''
  }
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.kc-overlay.open').forEach(fecharOverlay)
  }
})

// FRETE
function normalizarCidade(city) {
  return String(city || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function calcularFrete(city, state) {
  const cidade = normalizarCidade(city)
  const estado = String(state || '').trim().toUpperCase()

  if (estado !== 'CE') return null

  if (['fortaleza', 'caucaia'].includes(cidade)) return 15

  if (['maracanau', 'itaitinga', 'eusebio'].includes(cidade)) return 25

  return null
}

async function consultarFretePorCEP(cep) {
  const cepLimpo = String(cep || '').replace(/\D/g, '')

  if (cepLimpo.length !== 8) {
    throw new Error('Informe um CEP válido com 8 números.')
  }

  const response = await fetch(
    `https://viacep.com.br/ws/${cepLimpo}/json/`
  )

  if (!response.ok) {
    throw new Error('Não foi possível consultar o CEP. Tente novamente.')
  }

  const endereco = await response.json()

  if (endereco.erro) {
    throw new Error('CEP não encontrado. Confira os números informados.')
  }

  const frete = calcularFrete(endereco.localidade, endereco.uf)

  if (frete === null) {
    throw new Error(
      `Ainda não atendemos ${endereco.localidade}/${endereco.uf}. No momento, entregamos em Fortaleza, Caucaia, Maracanaú, Itaitinga e Eusébio.`
    )
  }

  return {
    cep: endereco.cep || cepLimpo,
    street: endereco.logradouro || '',
    neighborhood: endereco.bairro || '',
    city: endereco.localidade || '',
    state: endereco.uf || '',
    value: frete
  }
}

// DETALHES DO PRODUTO
function abrirDetalhes(productId) {
  const product = products.find(item => item.id === productId)
  if (!product) return

  const semEstoque = Number(product.stock) <= 0

  productModal.querySelector('.kc-modal-body').innerHTML = `
    <div class="kc-product-layout">
      <div>
        ${product.image
          ? `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}">`
          : '<div class="kc-status">Foto indisponível</div>'}
      </div>

      <div>
        <small>${escapeHTML(product.category)}</small>
        <h2>${escapeHTML(product.name)}</h2>

        <p>${escapeHTML(
          product.description || 'Conheça esta peça especial da KC Joias.'
        )}</p>

        <strong class="kc-product-price">${money(product.price)}</strong>

        <p>${semEstoque ? 'Produto indisponível no momento.' : 'Disponível para compra.'}</p>

        <div class="kc-shipping-box">
          <label for="shipping-cep-product">Consulte o frete pelo seu CEP</label>

          <div class="kc-shipping-row">
            <input
              id="shipping-cep-product"
              type="text"
              inputmode="numeric"
              maxlength="9"
              placeholder="00000-000"
              autocomplete="postal-code"
              value="${escapeHTML(freteConsultado?.cep || '')}"
            >

            <button class="kc-secondary" id="calculate-product-shipping" type="button">
              Calcular frete
            </button>
          </div>

          <p class="kc-shipping-result" id="product-shipping-result">
            ${freteConsultado
              ? `Entrega disponível para ${escapeHTML(freteConsultado.city)}/${escapeHTML(freteConsultado.state)}. ${freteConsultado.value === 0 ? 'Frete grátis!' : 'Frete: ' + money(freteConsultado.value)}`
              : 'Informe seu CEP para consultar a disponibilidade e o valor da entrega.'}
          </p>
        </div>

        <button
          class="kc-primary"
          id="add-to-cart"
          ${semEstoque || !freteConsultado ? 'disabled' : ''}
        >
          ${semEstoque ? 'Indisponível' : 'Adicionar à sacola'}
        </button>
      </div>
    </div>
  `

  const cepInput = productModal.querySelector('#shipping-cep-product')
  const calculateButton = productModal.querySelector('#calculate-product-shipping')
  const result = productModal.querySelector('#product-shipping-result')
  const addButton = productModal.querySelector('#add-to-cart')

  cepInput.addEventListener('input', () => {
    cepInput.value = cepInput.value
      .replace(/\D/g, '')
      .slice(0, 8)
      .replace(/^(\d{5})(\d)/, '$1-$2')

    const cepAtual = cepInput.value.replace(/\D/g, '')
    const cepAnterior = String(freteConsultado?.cep || '').replace(/\D/g, '')

    if (cepAtual !== cepAnterior) {
      freteConsultado = null
      addButton.disabled = true
      result.textContent = 'Calcule o frete para continuar.'
      result.className = 'kc-shipping-result'
    }
  })

  calculateButton.addEventListener('click', async () => {
    calculateButton.disabled = true
    calculateButton.textContent = 'Consultando...'
    result.textContent = 'Consultando o CEP...'
    result.className = 'kc-shipping-result'

    try {
      const endereco = await consultarFretePorCEP(cepInput.value)

      freteConsultado = endereco

      const subtotalAtual = cart.reduce(
        (total, item) => total + Number(item.price) * item.quantity,
        0
      )

      const subtotalComProduto = subtotalAtual + Number(product.price)
      const beneficios = calcularBeneficios(
        subtotalComProduto,
        obterQuantidadeTotal() + 1,
        endereco.city,
        endereco.state
      )

      result.textContent = beneficios.freteGratis
        ? `Entrega disponível para ${endereco.city}/${endereco.state}. Você já tem direito ao frete grátis!`
        : `Entrega disponível para ${endereco.city}/${endereco.state}. Frete: ${money(endereco.value)}.`

      result.className = 'kc-shipping-result'
      addButton.disabled = semEstoque

    } catch (error) {
      freteConsultado = null
      result.textContent = error.message || 'Não foi possível calcular o frete.'
      result.className = 'kc-shipping-result kc-error'
      addButton.disabled = true

    } finally {
      calculateButton.disabled = false
      calculateButton.textContent = 'Calcular frete'
    }
  })

  if (!semEstoque) {
    addButton.addEventListener('click', () => {
      if (!freteConsultado) {
        result.textContent = 'Calcule o frete antes de adicionar o produto.'
        result.className = 'kc-shipping-result kc-error'
        return
      }

      const added = adicionarSacola(product.id)

      if (added) {
        fecharOverlay(productModal)
        abrirSacola()
      }
    })
  }

  abrirOverlay(productModal)
}

// CATEGORIAS
function renderCategories() {
  const tabs = $('#category-tabs')

  tabs.innerHTML = `
    <button class="tab ${selectedCategory === 'Todos' ? 'active' : ''}"
      data-category="Todos">Todas</button>

    ${categories.map(category => `
      <button
        class="tab ${selectedCategory === category.name ? 'active' : ''}"
        data-category="${escapeHTML(category.name)}"
      >
        ${escapeHTML(category.name)}
      </button>
    `).join('')}
  `

  tabs.querySelectorAll('.tab').forEach(button => {
    button.addEventListener('click', () => {
      selectedCategory = button.dataset.category
      renderCategories()
      renderProducts()
    })
  })
}

// CATÁLOGO
function renderProducts() {
  const grid = $('#product-grid')

  const filtered = products.filter(product => {
    const matchesCategory =
      selectedCategory === 'Todos' || product.category === selectedCategory

    const matchesSearch =
      `${product.name} ${product.description || ''}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase())

    return matchesCategory && matchesSearch
  })

  grid.innerHTML = filtered.map(product => {
    const semEstoque = Number(product.stock) <= 0

    return `
      <article class="product-card">
        <div class="product-image">
          ${product.image ? `
            <img
              src="${escapeHTML(product.image)}"
              alt="${escapeHTML(product.name)}"
              loading="lazy"
            >
          ` : ''}

          <span class="product-category">
            ${escapeHTML(product.category)}
          </span>
        </div>

        <div class="product-info">
          <h3>${escapeHTML(product.name)}</h3>

          ${product.description ? `
            <p class="product-description">
              ${escapeHTML(product.description)}
            </p>
          ` : ''}

          <strong>${money(product.price)}</strong>

          <button
            class="add-button"
            data-details="${escapeHTML(product.id)}"
          >
            Ver detalhes →
          </button>

          <button
            class="kc-primary"
            data-add="${escapeHTML(product.id)}"
            ${semEstoque ? 'disabled' : ''}
          >
            ${semEstoque ? 'Indisponível' : 'Adicionar à sacola'}
          </button>
        </div>
      </article>
    `
  }).join('')

  $('#empty-message').hidden = filtered.length > 0

  grid.querySelectorAll('[data-details]').forEach(button => {
    button.addEventListener('click', () => {
      abrirDetalhes(button.dataset.details)
    })
  })

  grid.querySelectorAll('[data-add]').forEach(button => {
    button.addEventListener('click', () => {
      abrirDetalhes(button.dataset.add)
    })
  })
}

// SACOLA
function adicionarSacola(productId) {
  const product = products.find(item => item.id === productId)

  if (!product) return false

  const existing = cart.find(item => item.id === productId)
  const quantityInCart = existing ? existing.quantity : 0

  if (quantityInCart + 1 > Number(product.stock)) {
    alert(`Estoque disponível para ${product.name}: ${product.stock}.`)
    return false
  }

  if (existing) {
    existing.quantity++
  } else {
    cart.push({ ...product, quantity: 1 })
  }

  atualizarContador()
  return true
}

function atualizarContador() {
  const count = obterQuantidadeTotal()
  $('#cart-count').textContent = count
  salvarSacola()
}

// Guardamos só o produto e a quantidade. Preço e estoque vêm sempre do catálogo.
function salvarSacola() {
  try {
    localStorage.setItem(CHAVE_SACOLA, JSON.stringify(
      cart.map(item => ({ id: item.id, quantity: item.quantity }))
    ))
  } catch {
    // Sem armazenamento no navegador, a sacola vale só para esta visita.
  }
}

function restaurarSacola() {
  let salvos = []

  try {
    salvos = JSON.parse(localStorage.getItem(CHAVE_SACOLA)) || []
  } catch {
    return
  }

  if (!Array.isArray(salvos)) return

  cart = salvos.flatMap(salvo => {
    const product = products.find(item => item.id === salvo?.id)
    const quantity = Math.min(
      Math.floor(Number(salvo?.quantity)),
      Number(product?.stock)
    )

    return quantity > 0 ? [{ ...product, quantity }] : []
  })

  atualizarContador()
}

function renderSacola() {
  const body = cartModal.querySelector('.kc-modal-body')

  if (cart.length === 0) {
    body.innerHTML = `
      <p>Sua sacola está vazia.</p>
      <button class="kc-primary" id="continue-shopping">
        Continuar comprando
      </button>
    `

    body.querySelector('#continue-shopping').addEventListener('click', () => {
      fecharOverlay(cartModal)
      $('#colecao').scrollIntoView({ behavior: 'smooth' })
    })

    return
  }

  const subtotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  )

  const quantidade = obterQuantidadeTotal()
  const beneficios = calcularBeneficios(
    subtotal,
    quantidade,
    freteConsultado?.city,
    freteConsultado?.state
  )

  const mensagens = mensagemProximoBeneficio(quantidade, subtotal)

  body.innerHTML = `
    ${cart.map(item => `
      <div class="kc-cart-item">
        ${item.image
          ? `<img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}">`
          : '<div class="kc-status">KC</div>'}

        <div>
          <h4>${escapeHTML(item.name)}</h4>
          <p>${money(item.price)} cada</p>

          <div class="kc-quantity">
            <button data-action="minus" data-id="${escapeHTML(item.id)}">−</button>
            <span>${item.quantity}</span>
            <button data-action="plus" data-id="${escapeHTML(item.id)}">+</button>
            <button class="kc-remove" data-action="remove"
              data-id="${escapeHTML(item.id)}">Remover</button>
          </div>
        </div>

        <strong>${money(item.price * item.quantity)}</strong>
      </div>
    `).join('')}

    <div class="kc-promotion">
      <strong>Benefícios da sua compra</strong>
      ${mensagens.map(mensagem => `<div>✓ ${escapeHTML(mensagem)}</div>`).join('')}
    </div>

    <div class="kc-total">
      <span>Subtotal</span>
      <strong>${money(subtotal)}</strong>
    </div>

    <div class="kc-total">
      <span>Desconto (${beneficios.percentual}%)</span>
      <strong class="kc-discount">
        ${beneficios.desconto > 0 ? '- ' + money(beneficios.desconto) : money(0)}
      </strong>
    </div>

    <div class="kc-total">
      <span>Frete</span>
      <strong>
        ${beneficios.freteGratis
          ? '<span class="kc-discount">Grátis</span>'
          : freteConsultado
            ? money(freteConsultado.value)
            : 'A calcular'}
      </strong>
    </div>

    <p class="kc-status">
      ${freteConsultado
        ? `Entrega consultada para ${escapeHTML(freteConsultado.city)}/${escapeHTML(freteConsultado.state)}.`
        : 'O valor e a disponibilidade da entrega serão confirmados no checkout.'}
    </p>

    <div class="kc-total final">
      <span>Total estimado</span>
      <strong>
        ${beneficios.frete === null
          ? 'A calcular'
          : money(beneficios.total)}
      </strong>
    </div>

    <button class="kc-primary" id="go-checkout" style="width:100%">
      Continuar para entrega
    </button>
  `

  body.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const item = cart.find(product => product.id === button.dataset.id)
      if (!item) return

      if (button.dataset.action === 'plus') {
        const product = products.find(p => p.id === item.id)

        if (item.quantity + 1 > Number(product?.stock ?? 0)) {
          alert(`Estoque disponível: ${product?.stock ?? 0}.`)
          return
        }

        item.quantity++
      }

      if (button.dataset.action === 'minus') {
        item.quantity--

        if (item.quantity <= 0) {
          cart = cart.filter(product => product.id !== item.id)
        }
      }

      if (button.dataset.action === 'remove') {
        cart = cart.filter(product => product.id !== item.id)
      }

      atualizarContador()
      renderSacola()
    })
  })

  body.querySelector('#go-checkout').addEventListener('click', () => {
    fecharOverlay(cartModal)
    abrirCheckout()
  })
}

function abrirSacola() {
  renderSacola()
  abrirOverlay(cartModal)
}

$('#cart-button').addEventListener('click', abrirSacola)

// RESUMO DO FRETE E DESCONTO NO CHECKOUT
function atualizarResumoFrete() {
  const cityInput = checkoutModal.querySelector('[name="city"]')
  const stateInput = checkoutModal.querySelector('[name="state"]')
  const shippingPreview = checkoutModal.querySelector('#shipping-preview')
  const shippingValue = checkoutModal.querySelector('#shipping-value')
  const discountValue = checkoutModal.querySelector('#discount-value')
  const totalElement = checkoutModal.querySelector('#checkout-total')
  const promotionMessage = checkoutModal.querySelector('#checkout-promotion')

  if (!cityInput || !stateInput || !shippingPreview || !totalElement) return

  const subtotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  )

  const quantidade = obterQuantidadeTotal()
  const beneficios = calcularBeneficios(
    subtotal,
    quantidade,
    cityInput.value,
    stateInput.value
  )

  if (discountValue) {
    discountValue.textContent = beneficios.desconto > 0
      ? `- ${money(beneficios.desconto)} (${beneficios.percentual}%)`
      : money(0)
  }

  if (beneficios.freteOriginal === null) {
    shippingPreview.textContent = cityInput.value.trim()
      ? 'Não realizamos entregas para esta cidade. Atendemos Fortaleza, Caucaia, Maracanaú, Itaitinga e Eusébio, no Ceará.'
      : 'Informe o CEP para calcular o frete.'

    if (shippingValue) shippingValue.textContent = 'A consultar'
    totalElement.textContent = 'Aguardando endereço'
    return
  }

  shippingPreview.textContent = beneficios.freteGratis
    ? 'Você conquistou frete grátis para este pedido!'
    : 'Entrega disponível para sua região.'

  if (shippingValue) {
    shippingValue.textContent = beneficios.freteGratis
      ? 'Grátis'
      : money(beneficios.freteOriginal)
  }

  totalElement.textContent = money(beneficios.total)

  if (promotionMessage) {
    promotionMessage.innerHTML = mensagemProximoBeneficio(
      quantidade,
      subtotal
    ).map(mensagem => `<div>✓ ${escapeHTML(mensagem)}</div>`).join('')
  }
}

// Ao trocar o CEP, a cidade e o frete anteriores deixam de valer.
async function atualizarEnderecoPeloCEP() {
  const campo = nome => checkoutModal.querySelector(`[name="${nome}"]`)
  const aviso = checkoutModal.querySelector('#shipping-preview')
  const cepInput = campo('cep')
  const cep = cepInput.value.replace(/\D/g, '')

  freteConsultado = null
  campo('city').value = ''
  campo('state').value = ''
  atualizarResumoFrete()

  if (cep.length !== 8) return

  aviso.textContent = 'Consultando o CEP...'

  // Ignora a resposta se a cliente já digitou outro CEP ou reabriu o checkout.
  const aindaVale = () =>
    cepInput.isConnected && cepInput.value.replace(/\D/g, '') === cep

  try {
    const endereco = await consultarFretePorCEP(cep)
    if (!aindaVale()) return

    freteConsultado = endereco
    campo('street').value = endereco.street
    campo('neighborhood').value = endereco.neighborhood
    campo('city').value = endereco.city
    campo('state').value = endereco.state
    atualizarResumoFrete()
  } catch (error) {
    if (aindaVale()) {
      aviso.textContent = error.message || 'Não foi possível consultar o CEP.'
    }
  }
}

// CHECKOUT
function abrirCheckout() {
  if (cart.length === 0) {
    alert('Sua sacola está vazia.')
    return
  }

  const body = checkoutModal.querySelector('.kc-modal-body')

  const subtotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  )

  const quantidade = obterQuantidadeTotal()
  const beneficios = calcularBeneficios(subtotal, quantidade)

  body.innerHTML = `
    <p>Confira os dados da entrega e complete suas informações para finalizar o pedido.</p>

    <form id="checkout-form">
      <div class="kc-form-grid">
        <div class="kc-field full">
          <label>Nome completo *</label>
          <input name="customer_name" required maxlength="150" autocomplete="name">
        </div>

        <div class="kc-field">
          <label>E-mail *</label>
          <input name="customer_email" type="email" required autocomplete="email">
        </div>

        <div class="kc-field">
          <label>Telefone / WhatsApp *</label>
          <input name="customer_phone" type="tel" required autocomplete="tel">
        </div>

        <div class="kc-field full">
          <label>CEP *</label>
          <input name="cep" required maxlength="9" placeholder="00000-000" autocomplete="postal-code">
        </div>

        <div class="kc-field full">
          <label>Endereço *</label>
          <input name="street" required autocomplete="address-line1">
        </div>

        <div class="kc-field">
          <label>Número *</label>
          <input name="number" required>
        </div>

        <div class="kc-field">
          <label>Complemento</label>
          <input name="complement">
        </div>

        <div class="kc-field">
          <label>Bairro *</label>
          <input name="neighborhood" required autocomplete="address-level3">
        </div>

        <div class="kc-field">
          <label>Cidade *</label>
          <input name="city" required readonly placeholder="Preenchida pelo CEP">
        </div>

        <div class="kc-field">
          <label>Estado *</label>
          <input name="state" required readonly placeholder="Preenchido pelo CEP">
        </div>

        <div class="kc-field full">
          <label>Observações</label>
          <textarea name="notes" rows="3"></textarea>
        </div>
      </div>

      <div class="kc-promotion">
        <strong>Benefícios da sua compra</strong>
        <div id="checkout-promotion">
          ${mensagemProximoBeneficio(quantidade, subtotal)
            .map(mensagem => `<div>✓ ${escapeHTML(mensagem)}</div>`).join('')}
        </div>
      </div>

      <div class="kc-total">
        <span>Subtotal dos produtos</span>
        <strong>${money(subtotal)}</strong>
      </div>

      <div class="kc-total">
        <span>Desconto (${beneficios.percentual}%)</span>
        <strong class="kc-discount" id="discount-value">
          ${beneficios.desconto > 0 ? '- ' + money(beneficios.desconto) : money(0)}
        </strong>
      </div>

      <div class="kc-total">
        <span>Frete</span>
        <strong id="shipping-value">Aguardando endereço</strong>
      </div>

      <p class="kc-status" id="shipping-preview">
        Informe o CEP para calcular o frete.
      </p>

      <div class="kc-total final">
        <span>Total com entrega</span>
        <strong id="checkout-total">Aguardando endereço</strong>
      </div>

      <p class="kc-status">
        Fortaleza e Caucaia: R$ 15,00. Maracanaú, Itaitinga e Eusébio: R$ 25,00.
        Pedidos com subtotal a partir de R$ 500 têm frete grátis.
      </p>

      <p class="kc-status">
        O pedido será registrado e o pagamento será encaminhado pela InfinitePay.
        As opções de parcelamento serão apresentadas conforme as condições disponíveis no pagamento.
      </p>

      <button class="kc-primary" type="submit" style="width:100%">
        Ir para pagamento
      </button>
    </form>

    <p id="checkout-message" role="status"></p>
  `

  if (freteConsultado) {
    body.querySelector('[name="cep"]').value = freteConsultado.cep || ''
    body.querySelector('[name="street"]').value = freteConsultado.street || ''
    body.querySelector('[name="neighborhood"]').value = freteConsultado.neighborhood || ''
    body.querySelector('[name="city"]').value = freteConsultado.city || ''
    body.querySelector('[name="state"]').value = freteConsultado.state || ''
  }

  body.querySelector('[name="cep"]').addEventListener('input', event => {
    event.target.value = event.target.value
      .replace(/\D/g, '')
      .slice(0, 8)
      .replace(/^(\d{5})(\d)/, '$1-$2')

    atualizarEnderecoPeloCEP()
  })

  body.querySelector('#checkout-form').addEventListener(
    'submit',
    finalizarPedido
  )

  atualizarResumoFrete()
  abrirOverlay(checkoutModal)
}

// REGISTRO DO PEDIDO
async function finalizarPedido(event) {
  event.preventDefault()

  if (cart.length === 0) return

  const form = event.currentTarget
  const button = form.querySelector('button[type="submit"]')
  const message = checkoutModal.querySelector('#checkout-message')

  button.disabled = true
  button.textContent = 'Registrando pedido...'
  message.textContent = ''

  const formData = new FormData(form)
  const frete = calcularFrete(formData.get('city'), formData.get('state'))

  if (frete === null) {
    message.textContent = 'Informe um CEP atendido para calcular o frete. Entregamos em Fortaleza, Caucaia, Maracanaú, Itaitinga e Eusébio.'
    message.className = 'kc-error'
    button.disabled = false
    button.textContent = 'Ir para pagamento'
    return
  }

  // Guardamos a quantidade antes de limpar a sacola.
  const quantidadePedido = obterQuantidadeTotal()

  try {
    const shippingAddress = {
      cep: String(formData.get('cep')).trim(),
      street: String(formData.get('street')).trim(),
      number: String(formData.get('number')).trim(),
      complement: String(formData.get('complement') || '').trim(),
      neighborhood: String(formData.get('neighborhood')).trim(),
      city: String(formData.get('city')).trim(),
      state: String(formData.get('state')).trim().toUpperCase(),
      notes: String(formData.get('notes') || '').trim()
    }

    const items = cart.map(item => ({
      product_id: item.id,
      quantity: item.quantity
    }))

    const { data, error } = await supabase.rpc(
      'criar_pedido_publico',
      {
        p_customer_name: String(formData.get('customer_name')).trim(),
        p_customer_email: String(formData.get('customer_email')).trim(),
        p_customer_phone: String(formData.get('customer_phone')).trim(),
        p_shipping_address: shippingAddress,
        p_items: items
      }
    )

    if (error) throw error

    const order = Array.isArray(data) ? data[0] : data

    if (!order || !order.id) {
      throw new Error('O pedido não retornou uma confirmação válida.')
    }

    const subtotalConfirmado = Number(order.subtotal || 0)
    const percentual = obterPercentualDesconto(quantidadePedido)
    const desconto = Math.round(subtotalConfirmado * percentual) / 100

    // O total retornado pelo banco é a fonte definitiva.
    const freteConfirmado = Number(order.total) - (
      subtotalConfirmado - desconto
    )

    const resumoPedido = {
      subtotal: subtotalConfirmado,
      percentual,
      desconto,
      frete: Math.max(0, freteConfirmado),
      total: Number(order.total)
    }

    cart = []
    atualizarContador()

    try {
      localStorage.setItem(CHAVE_ULTIMO_PEDIDO, JSON.stringify({
        id: order.id,
        order_number: order.order_number
      }))
    } catch {
      // Serve apenas para mostrar o número do pedido na volta do pagamento.
    }

    try {
      await gerarLinkPagamento(order)
    } catch (paymentError) {
      console.error('Erro ao gerar pagamento:', paymentError)

      bodyResultadoPedido(
        order,
        paymentError.message || 'Não foi possível gerar o link de pagamento.',
        resumoPedido
      )
    }

  } catch (error) {
    console.error('Erro ao registrar pedido:', error)

    message.textContent =
      error.message || 'Não foi possível registrar seu pedido.'

    message.className = 'kc-error'

    button.disabled = false
    button.textContent = 'Tentar novamente'
  }
}

// PAGAMENTO INFINITEPAY
async function gerarLinkPagamento(order) {
  const { data, error } = await supabase.functions.invoke(
    'criar-checkout-kc',
    {
      body: {
        order_id: order.id
      }
    }
  )

  if (error) throw error

  if (!data?.success || !data?.checkout_url) {
    throw new Error(
      data?.message || data?.error || 'A InfinitePay não retornou um link de pagamento válido.'
    )
  }

  window.location.assign(data.checkout_url)
}

// RESULTADO DO PEDIDO
function bodyResultadoPedido(order, paymentError = '', resumo = {}) {
  const body = checkoutModal.querySelector('.kc-modal-body')

  body.innerHTML = `
    <div style="text-align:center;padding:25px 0">
      <h2>Pedido registrado!</h2>

      <p>
        Seu pedido ${order?.order_number ? '#' + order.order_number : ''} foi recebido pela KC Joias.
      </p>

      <div class="kc-status" style="text-align:left">
        <div class="kc-total">
          <span>Subtotal</span>
          <strong>${money(resumo.subtotal ?? order?.subtotal)}</strong>
        </div>

        <div class="kc-total">
          <span>Desconto (${Number(resumo.percentual || 0)}%)</span>
          <strong class="kc-discount">
            - ${money(resumo.desconto)}
          </strong>
        </div>

        <div class="kc-total">
          <span>Frete</span>
          <strong>
            ${Number(resumo.frete || 0) === 0
              ? 'Grátis'
              : money(resumo.frete)}
          </strong>
        </div>

        <div class="kc-total final">
          <span>Total do pedido</span>
          <strong>${money(resumo.total ?? order?.total)}</strong>
        </div>
      </div>

      ${paymentError ? `
        <p class="kc-error" id="payment-error">
          O pedido foi registrado, mas não conseguimos abrir o pagamento: ${escapeHTML(paymentError)}
        </p>
        <button class="kc-primary" id="retry-payment">
          Tentar gerar pagamento novamente
        </button>
      ` : `
        <p class="kc-status">
          Estamos encaminhando você para o pagamento seguro da InfinitePay.
        </p>
      `}

      <button class="kc-secondary" id="finish-order" style="display:block;width:100%;margin-top:14px">
        Voltar à loja
      </button>
    </div>
  `

  const retryButton = body.querySelector('#retry-payment')

  if (retryButton) {
    retryButton.addEventListener('click', async () => {
      retryButton.disabled = true
      retryButton.textContent = 'Gerando pagamento...'

      try {
        await gerarLinkPagamento(order)
      } catch (error) {
        console.error('Erro ao tentar gerar pagamento novamente:', error)

        const errorElement = body.querySelector('#payment-error')

        errorElement.textContent =
          'O pedido foi registrado, mas não conseguimos abrir o pagamento: ' +
          (error.message || 'Tente novamente.')

        retryButton.disabled = false
        retryButton.textContent = 'Tentar gerar pagamento novamente'
      }
    })
  }

  body.querySelector('#finish-order').addEventListener('click', () => {
    fecharOverlay(checkoutModal)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })
}

// VOLTA DO PAGAMENTO
// Os dados chegam pelo endereço da página e podem ser alterados por qualquer pessoa.
// Por isso a loja não afirma que o pagamento foi aprovado: quem confirma é o webhook.
function mostrarRetornoPagamento() {
  const params = new URLSearchParams(window.location.search)
  const referencia = params.get('order_nsu')

  if (!referencia || !params.get('transaction_nsu')) return

  let pedido = null

  try {
    pedido = JSON.parse(localStorage.getItem(CHAVE_ULTIMO_PEDIDO))
  } catch {
    // Sem o número salvo, a mensagem aparece sem ele.
  }

  const numero = pedido?.order_number &&
    [pedido.id, pedido.order_number].map(String).includes(referencia)
    ? ` #${pedido.order_number}`
    : ''

  let comprovante = ''

  try {
    const url = new URL(params.get('receipt_url'))

    if (url.protocol === 'https:' && /(^|\.)infinitepay\.io$/.test(url.hostname)) {
      comprovante = url.href
    }
  } catch {
    // Sem comprovante válido, o link não aparece.
  }

  const modal = criarOverlay('payment-return-modal', 'Obrigada pela sua compra!')

  modal.querySelector('.kc-modal-body').innerHTML = `
    <p class="kc-status">
      Recebemos o retorno do pagamento do seu pedido${escapeHTML(numero)}.
      Assim que a InfinitePay confirmar, começamos a preparar a entrega.
    </p>
    ${comprovante ? `
      <p class="kc-status">
        <a href="${escapeHTML(comprovante)}" target="_blank" rel="noopener noreferrer">
          <u>Ver comprovante da InfinitePay</u>
        </a>
      </p>
    ` : ''}
    <button class="kc-primary" id="close-payment-return">Voltar à loja</button>
  `

  modal.querySelector('#close-payment-return').addEventListener('click', () => {
    fecharOverlay(modal)
  })

  abrirOverlay(modal)

  // Limpa o endereço para o aviso não voltar ao recarregar a página.
  window.history.replaceState(null, '', window.location.pathname)
}

// BUSCA
$('#search-input').addEventListener('input', event => {
  searchTerm = event.target.value
  renderProducts()
})

// NAVEGAÇÃO POR CATEGORIA
document.querySelectorAll('[data-category-link], .category-card').forEach(button => {
  button.addEventListener('click', () => {
    const category = button.dataset.category || button.dataset.categoryLink

    if (categories.some(item => item.name === category)) {
      selectedCategory = category
      renderCategories()
      renderProducts()
    }

    $('#colecao').scrollIntoView({ behavior: 'smooth' })
  })
})

// CARREGAMENTO DO CATÁLOGO
async function carregarCatalogo() {
  const grid = $('#product-grid')

  try {
    const [categoriesResult, productsResult] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, slug')
        .eq('active', true)
        .order('name'),

      supabase
        .from('products')
        .select('id, sku, name, description, price, category_id, featured, stock, active, created_at')
        .eq('active', true)
        .order('featured', { ascending: false })
        .order('created_at', { ascending: false })
    ])

    if (categoriesResult.error) throw categoriesResult.error
    if (productsResult.error) throw productsResult.error

    categories = categoriesResult.data || []

    const categoryMap = new Map(
      categories.map(category => [category.id, category.name])
    )

    const productRows = productsResult.data || []
    const productIds = productRows.map(product => product.id)

    let images = []

    if (productIds.length > 0) {
      const { data, error } = await supabase
        .from('product_images')
        .select('product_id, storage_path, alt_text, position')
        .in('product_id', productIds)
        .order('position', { ascending: true })

      if (error) throw error

      images = data || []
    }

    const imageMap = new Map()

    images.forEach(image => {
      if (!imageMap.has(image.product_id)) {
        const { data } = supabase.storage
          .from('produtos-kc')
          .getPublicUrl(image.storage_path)

        imageMap.set(image.product_id, data.publicUrl)
      }
    })

    products = productRows.map(product => ({
      ...product,
      category: categoryMap.get(product.category_id) || 'Outras peças',
      image: imageMap.get(product.id) || ''
    }))

    restaurarSacola()
    renderCategories()
    renderProducts()

    if (products.length === 0) {
      grid.innerHTML = '<p>Nossos produtos estarão disponíveis em breve.</p>'
    }

  } catch (error) {
    console.error('Erro ao carregar catálogo:', error)

    grid.innerHTML = `
      <p>Não foi possível carregar os produtos. Tente novamente mais tarde.</p>
    `
  }
}

mostrarRetornoPagamento()
carregarCatalogo()
