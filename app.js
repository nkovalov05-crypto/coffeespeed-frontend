let cart = [];
let menuData = [];

document.addEventListener('DOMContentLoaded', () => {
  fetchMenu();
  setupValidation();
  document.getElementById('order-form').addEventListener('submit', handleOrderSubmit);
});

// Навігація між клієнтським виглядом і адмінкою
function switchTab(tab) {
  const clientView = document.getElementById('client-view');
  const adminView = document.getElementById('admin-view');
  const clientBtn = document.getElementById('nav-menu-btn');
  const adminBtn = document.getElementById('nav-admin-btn');

  if (tab === 'client') {
    clientView.style.display = 'block';
    adminView.style.display = 'none';
    clientBtn.classList.add('active');
    adminBtn.classList.remove('active');
  } else {
    clientView.style.display = 'none';
    adminView.style.display = 'block';
    adminBtn.classList.add('active');
    clientBtn.classList.remove('active');
    fetchAdminOrders();
  }
}

// 1. Завантаження меню з сервера
async function fetchMenu() {
  const menuContainer = document.getElementById('menu-container');
  try {
    const response = await fetch(`${CONFIG.API_URL}/menu`);
    const result = await response.json();

    if (result.status === 'success' && result.data.length > 0) {
      menuContainer.innerHTML = '';
      menuData = [];

      result.data.forEach(category => {
        category.menuItems.forEach(item => {
          menuData.push(item);
          const card = document.createElement('div');
          card.className = 'menu-card';
          card.innerHTML = `
            <div>
              <h3>${item.name}</h3>
              <p>${item.description || ''}</p>
              <div class="price">${item.price} ₴</div>
            </div>
            <button onclick="addToCart(${item.id})">Додати в кошик 🛒</button>
          `;
          menuContainer.appendChild(card);
        });
      });
    } else {
      menuContainer.innerHTML = '<p>Меню наразі порожнє.</p>';
    }
  } catch (error) {
    menuContainer.innerHTML = '<p class="status-msg error">Помилка зєднання з сервером Back-end.</p>';
  }
}

// 2. Управління кошиком (підтримка багатьох позицій)
function addToCart(itemId) {
  const menuItem = menuData.find(i => i.id === itemId);
  if (!menuItem) return;

  const cartItem = cart.find(i => i.menuItemId === itemId);
  if (cartItem) {
    cartItem.quantity += 1;
  } else {
    cart.push({ menuItemId: itemId, name: menuItem.name, price: menuItem.price, quantity: 1 });
  }

  updateCartUI();
}

function updateQuantity(itemId, delta) {
  const cartItem = cart.find(i => i.menuItemId === itemId);
  if (!cartItem) return;

  cartItem.quantity += delta;
  if (cartItem.quantity <= 0) {
    cart = cart.filter(i => i.menuItemId !== itemId);
  }

  updateCartUI();
}

function updateCartUI() {
  const cartContainer = document.getElementById('cart-items');
  const totalPriceElem = document.getElementById('cart-total-price');

  if (cart.length === 0) {
    cartContainer.innerHTML = '<p class="empty-cart">Кошик порожній. Оберіть позиції з меню вище.</p>';
    totalPriceElem.innerText = '0';
  } else {
    cartContainer.innerHTML = '';
    let total = 0;

    cart.forEach(item => {
      total += item.price * item.quantity;
      const div = document.createElement('div');
      div.className = 'cart-item';
      div.innerHTML = `
        <span><strong>${item.name}</strong> (${item.price} ₴)</span>
        <div class="cart-controls">
          <button class="btn-sm" onclick="updateQuantity(${item.menuItemId}, -1)">-</button>
          <span>${item.quantity}</span>
          <button class="btn-sm" onclick="updateQuantity(${item.menuItemId}, 1)">+</button>
        </div>
      `;
      cartContainer.appendChild(div);
    });

    totalPriceElem.innerText = total.toFixed(2);
  }

  validateForm();
}

// 3. Валідація полів форми
function setupValidation() {
  const inputs = ['customer-name', 'customer-phone', 'pickup-time'];
  inputs.forEach(id => {
    document.getElementById(id).addEventListener('input', validateForm);
  });
}

function validateForm() {
  const nameInput = document.getElementById('customer-name');
  const phoneInput = document.getElementById('customer-phone');
  const pickupInput = document.getElementById('pickup-time');
  const submitBtn = document.getElementById('submit-btn');

  let isValid = true;

  if (nameInput.value.trim().length < 2) {
    document.getElementById('err-customer').innerText = "Ім'я має бути не коротше 2 символів";
    isValid = false;
  } else {
    document.getElementById('err-customer').innerText = '';
  }

  const phoneRegex = /^\+?[0-9]{10,12}$/;
  if (!phoneRegex.test(phoneInput.value.trim())) {
    document.getElementById('err-phone').innerText = 'Некоректний номер (напр. +380971234567)';
    isValid = false;
  } else {
    document.getElementById('err-phone').innerText = '';
  }

  if (pickupInput.value.trim() === '') {
    document.getElementById('err-pickup').innerText = 'Вкажіть час забору';
    isValid = false;
  } else {
    document.getElementById('err-pickup').innerText = '';
  }

  if (cart.length === 0) {
    isValid = false;
  }

  submitBtn.disabled = !isValid;
  return isValid;
}

// 4. Надсилання замовлення
async function handleOrderSubmit(event) {
  event.preventDefault();
  if (!validateForm()) return;

  const statusMsg = document.getElementById('status-message');
  statusMsg.className = 'status-msg loading';
  statusMsg.innerText = 'Відправка замовлення...';

  const orderData = {
    customer: document.getElementById('customer-name').value.trim(),
    phone: document.getElementById('customer-phone').value.trim(),
    pickupTime: document.getElementById('pickup-time').value.trim(),
    items: cart.map(i => ({ menuItemId: i.menuItemId, quantity: i.quantity }))
  };

  try {
    const response = await fetch(`${CONFIG.API_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });

    const result = await response.json();

    if (response.ok && result.status === 'success') {
      statusMsg.className = 'status-msg success';
      statusMsg.innerText = `Замовлення успішно створено! Номер замовлення: #${result.data.id}`;
      cart = [];
      document.getElementById('order-form').reset();
      updateCartUI();
    } else {
      statusMsg.className = 'status-msg error';
      statusMsg.innerText = `Помилка: ${result.message || 'Перевірте введені дані'}`;
    }
  } catch (error) {
    statusMsg.className = 'status-msg error';
    statusMsg.innerText = 'Не вдалося зв’язатися з сервером.';
  }
}

// 5. Адмін-панель для перегляду та зміни статусів
async function fetchAdminOrders() {
  const container = document.getElementById('admin-orders-container');
  container.innerHTML = '<p class="loading">Завантаження замовлень...</p>';

  try {
    const response = await fetch(`${CONFIG.API_URL}/orders`);
    const result = await response.json();

    if (result.status === 'success' && result.data.length > 0) {
      container.innerHTML = '';
      result.data.forEach(order => {
        const card = document.createElement('div');
        card.className = `order-card ${order.status}`;
        
        const itemsList = order.items
          .map(i => `<li>${i.menuItem ? i.menuItem.name : 'Товар'} x ${i.quantity}</li>`)
          .join('');

        card.innerHTML = `
          <h3>Замовлення #${order.id} — ${order.customer} (${order.phone})</h3>
          <p><strong>Час забору:</strong> ${order.pickupTime}</p>
          <p><strong>Сума:</strong> ${order.totalAmount} ₴</p>
          <p><strong>Склад:</strong></p>
          <ul>${itemsList}</ul>
          <label><strong>Змінити статус:</strong></label>
          <select class="status-select" onchange="updateStatus(${order.id}, this.value)">
            <option value="RECEIVED" ${order.status === 'RECEIVED' ? 'selected' : ''}>Отримано (RECEIVED)</option>
            <option value="IN_PROGRESS" ${order.status === 'IN_PROGRESS' ? 'selected' : ''}>Готується (IN_PROGRESS)</option>
            <option value="READY" ${order.status === 'READY' ? 'selected' : ''}>Готово (READY)</option>
            <option value="COMPLETED" ${order.status === 'COMPLETED' ? 'selected' : ''}>Завершено (COMPLETED)</option>
            <option value="CANCELLED" ${order.status === 'CANCELLED' ? 'selected' : ''}>Скасовано (CANCELLED)</option>
          </select>
        `;
        container.appendChild(card);
      });
    } else {
      container.innerHTML = '<p>Замовлень поки немає.</p>';
    }
  } catch (error) {
    container.innerHTML = '<p class="status-msg error">Не вдалося завантажити список замовлень.</p>';
  }
}

async function updateStatus(orderId, newStatus) {
  try {
    const response = await fetch(`${CONFIG.API_URL}/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });

    const result = await response.json();
    if (result.status === 'success') {
      alert(`Статус замовлення #${orderId} успішно змінено на ${newStatus}`);
      fetchAdminOrders();
    } else {
      alert(`Помилка: ${result.message}`);
    }
  } catch (error) {
    alert('Помилка при оновленні статусу.');
  }
}