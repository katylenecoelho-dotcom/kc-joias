
import { supabase } from './supabase.js'

const $ = (id) => document.getElementById(id)

const screens = {
  login: $('loginCard'),
  resetPassword: $('resetPasswordCard'),
  dashboard: $('dashboardCard'),
  products: $('productsPanel'),
  stock: $('stockPanel'),
  orders: $('ordersPanel'),
  customers: $('customersPanel'),
  payments: $('paymentsPanel'),
  settings: $('settingsPanel')
}

let editingProductId = null
let categories = []
let recoveryMode = false

function mostrarTela(tela) {
  Object.entries(screens).forEach(([name, element]) => {
    if (element) element.hidden = name !== tela
  })
  window.scrollTo(0, 0)
}

function moeda(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  })
}

function escapar(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char])
}

function dataBR(value) {
  return value ? new Date(value).toLocaleDateString('pt-BR') : '—'
}

async function verificarAdministrador(user) {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error || !data) {
    await supabase.auth.signOut()
    throw new Error('Esta conta não tem autorização administrativa.')
  }
}

async function carregarPainel() {
  const [products, orders, payments] = await Promise.all([
    supabase.from('products').select('id, stock').eq('active', true),
    supabase.from('orders').select('id, total, status'),
    supabase.from('payments').select('amount, status')
  ])

  if (products.error || orders.error || payments.error) return

  $('metricProducts').textContent = products.data.length
  $('metricOrders').textContent = orders.data.length

  const vendas = payments.data
    .filter(payment => payment.status === 'approved')
    .reduce((total, payment) => total + Number(payment.amount), 0)

  $('metricSales').textContent = moeda(vendas)

  const estoqueBaixo = products.data.filter(
    product => Number(product.stock) <= 2
  ).length

  $('metricStock').textContent = estoqueBaixo
}

/* LOGIN */

$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  $('message').textContent = ''
  $('loginButton').disabled = true
  $('loginButton').textContent = 'Verificando...'

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value
    })

    if (error) throw error

    await verificarAdministrador(data.user)
    mostrarTela('dashboard')
    await carregarPainel()

  } catch (error) {
    $('message').textContent = error.message

  } finally {
    $('loginButton').disabled = false
    $('loginButton').textContent = 'Entrar'
  }
})

/* RECUPERAÇÃO DE SENHA */

$('forgotPasswordButton').addEventListener('click', async () => {
  const email = $('email').value.trim()
  const button = $('forgotPasswordButton')

  $('message').textContent = ''

  if (!email) {
    $('message').textContent =
      'Informe seu e-mail para receber o link de recuperação.'
    $('email').focus()
    return
  }

  button.disabled = true
  button.textContent = 'Enviando...'

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin.html`
    })

    if (error) throw error

    $('message').textContent =
      'Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha.'

  } catch (error) {
    $('message').textContent =
      error.message || 'Não foi possível enviar o e-mail.'

  } finally {
    button.disabled = false
    button.textContent = 'Esqueci minha senha'
  }
})

/* DETECTAR LINK DE RECUPERAÇÃO */

supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    recoveryMode = true
    mostrarTela('resetPassword')
  }
})

/* CADASTRAR NOVA SENHA */

$('resetPasswordForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  const password = $('newPassword').value
  const confirmation = $('confirmPassword').value
  const button = $('resetPasswordButton')

  $('resetMessage').textContent = ''

  if (password.length < 8) {
    $('resetMessage').textContent =
      'A senha precisa ter pelo menos 8 caracteres.'
    return
  }

  if (password !== confirmation) {
    $('resetMessage').textContent =
      'As senhas digitadas não são iguais.'
    return
  }

  button.disabled = true
  button.textContent = 'Salvando...'

  try {
    const { error } = await supabase.auth.updateUser({
      password
    })

    if (error) throw error

    $('resetMessage').textContent =
      'Senha alterada com sucesso! Você já pode entrar com sua nova senha.'

    await supabase.auth.signOut()

    $('resetPasswordForm').reset()
    recoveryMode = false

    setTimeout(() => {
      mostrarTela('login')
      $('message').textContent = 'Sua senha foi atualizada. Faça login novamente.'
      $('resetMessage').textContent = ''
    }, 1800)

  } catch (error) {
    $('resetMessage').textContent =
      error.message || 'Não foi possível alterar sua senha.'

  } finally {
    button.disabled = false
    button.textContent = 'Salvar nova senha'
  }
})

$('logoutButton').addEventListener('click', async () => {
  await supabase.auth.signOut()
  mostrarTela('login')
})

/* NAVEGAÇÃO */

$('productsButton').addEventListener('click', async () => {
  mostrarTela('products')
  await carregarCategorias()
  await carregarProdutos()
})

$('stockButton').addEventListener('click', async () => {
  mostrarTela('stock')
  await carregarEstoque()
})

$('ordersButton').addEventListener('click', async () => {
  mostrarTela('orders')
  await carregarPedidos()
})

$('customersButton').addEventListener('click', async () => {
  mostrarTela('customers')
  await carregarClientes()
})

$('paymentsButton').addEventListener('click', async () => {
  mostrarTela('payments')
  await carregarPagamentos()
})

$('settingsButton').addEventListener('click', () => {
  mostrarTela('settings')
})

$('backButton').addEventListener('click', () => {
  $('productForm').hidden = true
  mostrarTela('dashboard')
})

$('backStockButton').addEventListener('click', () => {
  mostrarTela('dashboard')
})

document.querySelectorAll('[data-back]').forEach(button => {
  button.addEventListener('click', () => mostrarTela('dashboard'))
})

/* CATEGORIAS */

async function carregarCategorias() {
  const select = $('productCategory')

  select.innerHTML = '<option value="">Carregando categorias...</option>'

  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, active')
    .order('name')

  if (error) {
    select.innerHTML = '<option value="">Erro ao carregar categorias</option>'
    alert('Erro ao carregar categorias: ' + error.message)
    console.error('Erro nas categorias:', error)
    return
  }

  categories = data || []

  const categoriasAtivas = categories.filter(category => category.active)

  select.innerHTML = '<option value="">Sem categoria</option>'

  categoriasAtivas.forEach(category => {
    const option = document.createElement('option')
    option.value = category.id
    option.textContent = category.name
    select.appendChild(option)
  })

  $('categoryList').innerHTML = categories.map(category => `
    <div class="category-item">
      <span>${escapar(category.name)}</span>
      <button
        type="button"
        data-category="${category.id}"
        data-active="${category.active}"
      >
        ${category.active ? 'Desativar' : 'Ativar'}
      </button>
    </div>
  `).join('') || '<p class="form-hint">Nenhuma categoria cadastrada.</p>'

  $('categoryList').querySelectorAll('[data-category]').forEach(button => {
    button.addEventListener('click', async () => {
      const id = button.dataset.category
      const active = button.dataset.active === 'true'

      const { error } = await supabase
        .from('categories')
        .update({ active: !active })
        .eq('id', id)

      if (error) {
        alert('Não foi possível alterar a categoria: ' + error.message)
        return
      }

      await carregarCategorias()
    })
  })

  console.log('Categorias carregadas:', categories)
}

$('categoryForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  const name = $('categoryName').value.trim()

  if (!name) return

  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  const { error } = await supabase
    .from('categories')
    .insert({ name, slug, active: true })

  if (error) {
    alert('Não foi possível cadastrar a categoria: ' + error.message)
    return
  }

  $('categoryForm').reset()

  await carregarCategorias()

  alert('Categoria cadastrada com sucesso!')
})

/* PRODUTOS */

$('newProductButton').addEventListener('click', async () => {
  editingProductId = null

  $('productForm').reset()
  $('productMessage').textContent = ''
  $('productFormTitle').textContent = 'Novo produto'
  $('saveProductButton').textContent = 'Salvar produto'
  $('productStock').disabled = false

  await carregarCategorias()

  $('productForm').hidden = false
  $('productName').focus()
})

$('cancelProductButton').addEventListener('click', () => {
  editingProductId = null
  $('productForm').hidden = true
})

async function carregarProdutos() {
  $('productList').textContent = 'Carregando produtos...'

  const { data, error } = await supabase
    .from('products')
    .select(`
      id, sku, name, description, category_id,
      price, cost_price, stock, active, featured,
      product_images(storage_path, position),
      categories(name)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    $('productList').textContent =
      'Erro ao carregar produtos: ' + error.message
    return
  }

  $('productCount').textContent =
    `${data.length} ${data.length === 1 ? 'produto' : 'produtos'}`

  if (!data.length) {
    $('productList').innerHTML =
      '<p class="empty-products">Nenhum produto cadastrado ainda.</p>'
    return
  }

  $('productList').innerHTML = data.map(product => {
    const images = (product.product_images || [])
      .sort((a, b) => a.position - b.position)

    const image = images.length
      ? supabase.storage
          .from('produtos-kc')
          .getPublicUrl(images[0].storage_path).data.publicUrl
      : null

    return `
      <article class="product-admin-card">
        ${image
          ? `<img src="${image}" alt="${escapar(product.name)}">`
          : '<div class="product-placeholder">Sem foto</div>'}

        <div class="product-admin-info">
          <h3>${escapar(product.name)}</h3>
          <p>${product.sku ? 'Código: ' + escapar(product.sku) : 'Sem código'}</p>
          <p>${escapar(product.categories?.name || 'Sem categoria')}</p>
          <p>${moeda(product.price)} · Estoque: ${product.stock}</p>

          <span class="${product.active ? 'status-active' : 'status-inactive'}">
            ${product.active ? 'Ativo' : 'Inativo'}
          </span>

          <div class="card-actions">
            <button type="button" data-edit="${product.id}">Editar</button>
            <button type="button" class="light-button" data-toggle="${product.id}">
              ${product.active ? 'Desativar' : 'Ativar'}
            </button>
          </div>
        </div>
      </article>
    `
  }).join('')

  document.querySelectorAll('[data-edit]').forEach(button => {
    button.addEventListener('click', async () => {
      const product = data.find(item => item.id === button.dataset.edit)
      await editarProduto(product)
    })
  })

  document.querySelectorAll('[data-toggle]').forEach(button => {
    button.addEventListener('click', async () => {
      const product = data.find(item => item.id === button.dataset.toggle)
      const action = product.active ? 'desativar' : 'ativar'

      if (!confirm(`Deseja ${action} "${product.name}"?`)) return

      const { error } = await supabase
        .from('products')
        .update({ active: !product.active })
        .eq('id', product.id)

      if (error) {
        alert('Erro: ' + error.message)
        return
      }

      await carregarProdutos()
      await carregarPainel()
    })
  })
}

async function editarProduto(product) {
  editingProductId = product.id

  await carregarCategorias()

  $('productName').value = product.name || ''
  $('productSku').value = product.sku || ''
  $('productDescription').value = product.description || ''
  $('productCategory').value = product.category_id || ''
  $('productPrice').value = product.price
  $('productCost').value = product.cost_price ?? ''
  $('productStock').value = product.stock
  $('productStock').disabled = true
  $('productFeatured').checked = Boolean(product.featured)
  $('productPhotos').value = ''

  $('productMessage').textContent = ''
  $('productFormTitle').textContent = 'Editar produto'
  $('saveProductButton').textContent = 'Salvar alterações'

  $('productForm').hidden = false
  $('productName').focus()
}

$('productForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  const button = $('saveProductButton')

  button.disabled = true
  button.textContent = 'Salvando...'
  $('productMessage').textContent = ''

  try {
    const name = $('productName').value.trim()
    const sku = $('productSku').value.trim()
    const description = $('productDescription').value.trim()
    const category_id = $('productCategory').value || null
    const price = Number($('productPrice').value)
    const costValue = $('productCost').value
    const stock = Number($('productStock').value)
    const featured = $('productFeatured').checked
    const files = Array.from($('productPhotos').files)

    if (!name || !Number.isFinite(price) || price <= 0) {
      throw new Error('Informe um nome e um preço válido.')
    }

    if (!editingProductId && (!Number.isInteger(stock) || stock < 0)) {
      throw new Error('Informe uma quantidade de estoque válida.')
    }

    if (costValue !== '' && (!Number.isFinite(Number(costValue)) || Number(costValue) < 0)) {
      throw new Error('Informe um custo válido.')
    }

    const productData = {
      name,
      sku: sku || null,
      description: description || null,
      category_id,
      price,
      cost_price: costValue === '' ? null : Number(costValue),
      featured
    }

    let product

    if (editingProductId) {
      const { data, error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', editingProductId)
        .select()
        .single()

      if (error) throw error

      product = data

    } else {
      const { data, error } = await supabase
        .from('products')
        .insert({ ...productData, stock })
        .select()
        .single()

      if (error) throw error

      product = data

      if (stock > 0) {
        const { error: movementError } = await supabase
          .from('stock_movements')
          .insert({
            product_id: product.id,
            quantity_change: stock,
            reason: 'estoque_inicial',
            notes: 'Estoque inicial do cadastro'
          })

        if (movementError) {
          console.error(
            'Não foi possível registrar o histórico inicial:',
            movementError
          )
        }
      }
    }

    const imageErrors = []

    const { data: existingImages } = await supabase
      .from('product_images')
      .select('position')
      .eq('product_id', product.id)

    let position = existingImages?.length
      ? Math.max(...existingImages.map(item => item.position)) + 1
      : 0

    for (const file of files) {
      if (!file.type.startsWith('image/')) continue

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = `${product.id}/${crypto.randomUUID()}-${safeName}`

      const { error: uploadError } = await supabase.storage
        .from('produtos-kc')
        .upload(path, file)

      if (uploadError) {
        imageErrors.push(file.name)
        continue
      }

      const { error: imageError } = await supabase
        .from('product_images')
        .insert({
          product_id: product.id,
          storage_path: path,
          position: position++
        })

      if (imageError) {
        imageErrors.push(file.name)
        console.error('Erro ao registrar foto:', imageError)
      }
    }

    editingProductId = null

    $('productForm').reset()
    $('productStock').disabled = false
    $('productForm').hidden = true

    await carregarProdutos()
    await carregarPainel()

    alert(imageErrors.length
      ? 'Produto salvo. Algumas fotos não foram adicionadas: ' +
        imageErrors.join(', ')
      : 'Produto salvo com sucesso!')

  } catch (error) {
    $('productMessage').textContent =
      error.message || 'Não foi possível salvar.'

  } finally {
    button.disabled = false
    button.textContent = editingProductId
      ? 'Salvar alterações'
      : 'Salvar produto'
  }
})

/* ESTOQUE */

async function carregarEstoque() {
  const select = $('stockProduct')
  const list = $('stockList')

  select.innerHTML = '<option value="">Selecione um produto</option>'
  list.textContent = 'Carregando...'

  const { data: products, error } = await supabase
    .from('products')
    .select('id, name, stock')
    .order('name')

  if (error) {
    list.textContent = error.message
    return
  }

  products.forEach(product => {
    const option = document.createElement('option')
    option.value = product.id
    option.textContent = `${product.name} — ${product.stock} unidades`
    select.append(option)
  })

  const { data, error: historyError } = await supabase
    .from('stock_movements')
    .select('quantity_change, reason, notes, created_at, products(name)')
    .order('created_at', { ascending: false })
    .limit(30)

  if (historyError) {
    list.textContent = historyError.message
    return
  }

  if (!data.length) {
    list.textContent = 'Nenhuma movimentação registrada.'
    return
  }

  list.innerHTML = data.map(item => `
    <article class="product-admin-card">
      <div class="product-admin-info">
        <h3>${escapar(item.products?.name || 'Produto')}</h3>
        <p>${item.quantity_change > 0 ? '+' : ''}${item.quantity_change} unidades</p>
        <p>${escapar(item.reason)} · ${dataBR(item.created_at)}</p>
        ${item.notes ? `<p>${escapar(item.notes)}</p>` : ''}
      </div>
    </article>
  `).join('')
}

$('stockForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  const button = $('saveStockButton')
  button.disabled = true
  $('stockMessage').textContent = ''

  try {
    const productId = $('stockProduct').value
    const type = $('stockType').value
    const quantity = Number($('stockQuantity').value)
    const reason = $('stockReason').value
    const notes = $('stockNotes').value.trim()

    if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
      throw new Error('Selecione um produto e informe uma quantidade válida.')
    }

    const { error } = await supabase.rpc('registrar_movimentacao_estoque', {
      p_product_id: productId,
      p_quantity_change: type === 'entrada' ? quantity : -quantity,
      p_reason: reason,
      p_notes: notes || null
    })

    if (error) throw error

    $('stockForm').reset()
    $('stockMessage').textContent = 'Movimentação registrada com sucesso!'

    await carregarEstoque()
    await carregarPainel()

  } catch (error) {
    $('stockMessage').textContent = error.message

  } finally {
    button.disabled = false
  }
})

/* PEDIDOS */

const orderStatuses = [
  ['pending', 'Pendente'],
  ['awaiting_payment', 'Aguardando pagamento'],
  ['processing', 'Em preparação'],
  ['shipped', 'Enviado'],
  ['delivered', 'Entregue'],
  ['cancelled', 'Cancelado']
]

function enderecoEntrega(address) {
  if (!address) return '<p>Sem endereço de entrega registrado</p>'

  const rua = [address.street, address.number, address.complement]
    .filter(Boolean).join(', ')

  const cidade = [address.city, address.state].filter(Boolean).join('/')

  const linha = [rua, address.neighborhood, cidade, address.cep && `CEP ${address.cep}`]
    .filter(Boolean).join(' · ')

  return `
    <p><strong>Entrega:</strong> ${escapar(linha)}</p>
    ${address.notes ? `<p><strong>Observações:</strong> ${escapar(address.notes)}</p>` : ''}
  `
}

async function carregarPedidos() {
  $('ordersList').textContent = 'Carregando pedidos...'

  const { data, error } = await supabase
    .from('orders')
    .select(`
      id, order_number, customer_name, customer_email,
      customer_phone, shipping_address, total, status, created_at,
      order_items(product_name, quantity, unit_price, subtotal)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    $('ordersList').textContent =
      'Erro ao carregar pedidos: ' + error.message
    return
  }

  if (!data.length) {
    $('ordersList').innerHTML =
      '<p class="empty-products">Nenhum pedido recebido ainda.</p>'
    return
  }

  $('ordersList').innerHTML = data.map(order => {
    const statusAtual = orderStatuses.some(([value]) => value === order.status)
      ? ''
      : `<option value="${escapar(order.status)}" selected disabled>${order.status === 'paid' ? 'Pago — confirmado pela InfinitePay' : escapar(order.status)}</option>`

    return `
      <article class="product-admin-card">
        <div class="product-admin-info">
          <h3>Pedido #${order.order_number}</h3>
          <p><strong>${escapar(order.customer_name)}</strong></p>
          <p>${escapar(order.customer_email || 'Sem e-mail')} · ${escapar(order.customer_phone || 'Sem telefone')}</p>
          <p>${dataBR(order.created_at)} · ${moeda(order.total)}</p>
          <p>${(order.order_items || []).map(item =>
            `${escapar(item.product_name)} (${item.quantity}x)`
          ).join(', ') || 'Sem itens listados'}</p>
          ${enderecoEntrega(order.shipping_address)}

          <div class="order-status">
            <select data-order-status="${order.id}">
              ${statusAtual}
              ${orderStatuses.map(([value, label]) =>
                `<option value="${value}" ${order.status === value ? 'selected' : ''}>${label}</option>`
              ).join('')}
            </select>

            <button type="button" data-save-order="${order.id}">
              Atualizar
            </button>
          </div>
        </div>
      </article>
    `
  }).join('')

  document.querySelectorAll('[data-save-order]').forEach(button => {
    button.addEventListener('click', async () => {
      const id = button.dataset.saveOrder
      const select = document.querySelector(
        `[data-order-status="${id}"]`
      )
      const status = select.value

      if (status === 'paid') {
        alert('O status Pago só poderá ser definido pela confirmação da InfinitePay.')
        return
      }

      button.disabled = true

      const { error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)

      button.disabled = false

      if (error) {
        alert('Não foi possível atualizar o pedido: ' + error.message)
        return
      }

      alert('Pedido atualizado!')

      await carregarPedidos()
      await carregarPainel()
    })
  })
}

/* CLIENTES */

async function carregarClientes() {
  $('customersList').textContent = 'Carregando clientes...'

  const { data, error } = await supabase
    .from('orders')
    .select(`
      customer_name, customer_email, customer_phone,
      created_at, total, status
    `)
    .order('created_at', { ascending: false })

  if (error) {
    $('customersList').textContent = error.message
    return
  }

  const customers = new Map()

  data.forEach(order => {
    const key = (
      order.customer_email ||
      order.customer_phone ||
      order.customer_name
    ).toLowerCase()

    if (!customers.has(key)) {
      customers.set(key, {
        name: order.customer_name,
        email: order.customer_email,
        phone: order.customer_phone,
        orders: [],
        total: 0
      })
    }

    const customer = customers.get(key)

    customer.orders.push(order)

    if (order.status !== 'cancelled') {
      customer.total += Number(order.total)
    }
  })

  const list = [...customers.values()]

  if (!list.length) {
    $('customersList').innerHTML =
      '<p class="empty-products">Os clientes aparecerão aqui após os primeiros pedidos.</p>'
    return
  }

  $('customersList').innerHTML = list.map(customer => `
    <article class="product-admin-card">
      <div class="product-admin-info">
        <h3>${escapar(customer.name)}</h3>
        <p>${escapar(customer.email || 'Sem e-mail')}</p>
        <p>${escapar(customer.phone || 'Sem telefone')}</p>
        <p>${customer.orders.length} pedido(s) · Total em pedidos: ${moeda(customer.total)}</p>
        <p>Último pedido: ${dataBR(customer.orders[0].created_at)}</p>
      </div>
    </article>
  `).join('')
}

/* PAGAMENTOS */

async function carregarPagamentos() {
  $('paymentOrder').innerHTML =
    '<option value="">Carregando pedidos...</option>'

  $('paymentsList').textContent = 'Carregando pagamentos...'

  const [ordersResult, paymentsResult] = await Promise.all([
    supabase.from('orders')
      .select('id, order_number, customer_name, total, status')
      .in('status', ['pending', 'awaiting_payment'])
      .order('created_at', { ascending: false }),

    supabase.from('payments')
      .select(`
        id, order_id, provider, payment_link, amount,
        status, created_at, orders(order_number, customer_name)
      `)
      .order('created_at', { ascending: false })
  ])

  if (ordersResult.error) {
    $('paymentOrder').innerHTML =
      '<option value="">Erro ao carregar pedidos</option>'

    $('paymentMessage').textContent = ordersResult.error.message
    return
  }

  $('paymentOrder').innerHTML =
    '<option value="">Selecione um pedido</option>' +
    ordersResult.data.map(order => `
      <option value="${order.id}">
        Pedido #${order.order_number} — ${escapar(order.customer_name)} — ${moeda(order.total)}
      </option>
    `).join('')

  if (paymentsResult.error) {
    $('paymentsList').textContent = paymentsResult.error.message
    return
  }

  if (!paymentsResult.data.length) {
    $('paymentsList').innerHTML =
      '<p class="empty-products">Nenhum pagamento registrado.</p>'
    return
  }

  $('paymentsList').innerHTML = paymentsResult.data.map(payment => `
    <article class="product-admin-card">
      <div class="product-admin-info">
        <h3>Pedido #${payment.orders?.order_number || '—'}</h3>
        <p>${escapar(payment.orders?.customer_name || '')}</p>
        <p>${escapar(payment.provider)} · ${moeda(payment.amount)}</p>
        <p>Status: ${escapar(payment.status)} · ${dataBR(payment.created_at)}</p>

        ${payment.payment_link
          ? `<p><a href="${escapar(payment.payment_link)}" target="_blank" rel="noopener noreferrer">Abrir link de pagamento</a></p>`
          : ''}
      </div>
    </article>
  `).join('')
}

$('paymentForm').addEventListener('submit', async (event) => {
  event.preventDefault()

  const button = $('savePaymentButton')

  button.disabled = true
  $('paymentMessage').textContent = ''

  try {
    const orderId = $('paymentOrder').value
    const link = $('paymentLink').value.trim()

    if (!orderId || !link) {
      throw new Error('Selecione o pedido e informe o link.')
    }

    let parsedUrl

    try {
      parsedUrl = new URL(link)
    } catch {
      throw new Error('Informe um link válido.')
    }

    if (parsedUrl.protocol !== 'https:') {
      throw new Error('O link de pagamento precisa começar com https://')
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, total')
      .eq('id', orderId)
      .single()

    if (orderError) throw orderError

    const { error } = await supabase
      .from('payments')
      .insert({
        order_id: order.id,
        provider: 'InfinitePay',
        payment_link: link,
        amount: order.total,
        status: 'pending'
      })

    if (error) throw error

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        status: 'awaiting_payment',
        updated_at: new Date().toISOString()
      })
      .eq('id', order.id)

    if (updateError) throw updateError

    $('paymentForm').reset()
    $('paymentMessage').textContent = 'Link registrado com sucesso!'

    await carregarPagamentos()
    await carregarPainel()

  } catch (error) {
    $('paymentMessage').textContent = error.message

  } finally {
    button.disabled = false
  }
})

/* INICIALIZAÇÃO */

async function iniciar() {
  const hashParams = new URLSearchParams(
    window.location.hash.substring(1)
  )

  const queryParams = new URLSearchParams(
    window.location.search
  )

  if (
    hashParams.get('type') === 'recovery' ||
    queryParams.get('type') === 'recovery'
  ) {
    recoveryMode = true
    mostrarTela('resetPassword')
    return
  }

  // O Supabase devolve o erro no endereço quando o link de senha não vale mais.
  if (hashParams.get('error') || queryParams.get('error')) {
    const code = hashParams.get('error_code') || queryParams.get('error_code')

    mostrarTela('login')
    $('message').textContent = code === 'otp_expired'
      ? 'Este link de recuperação venceu ou já foi usado. Informe seu e-mail e clique em "Esqueci minha senha" para receber outro.'
      : 'Não foi possível validar o link. Informe seu e-mail e clique em "Esqueci minha senha" para receber outro.'
    window.history.replaceState(null, '', window.location.pathname)
    return
  }

  const { data, error } = await supabase.auth.getSession()

  if (error || !data.session) {
    mostrarTela('login')
    return
  }

  if (recoveryMode) {
    mostrarTela('resetPassword')
    return
  }

  try {
    await verificarAdministrador(data.session.user)
    mostrarTela('dashboard')
    await carregarPainel()

  } catch {
    mostrarTela('login')
  }
}

iniciar()
