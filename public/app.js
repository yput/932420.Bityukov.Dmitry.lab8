document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const modal = document.getElementById('modal');
  const form = document.getElementById('transaction-form');
  const tbody = document.getElementById('transaction-list');
  const filterForm = document.getElementById('filter-form');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).classList.add('active');
    });
  });

  const openModal = (data = null) => {
    form.reset();
    document.getElementById('t-id').value = '';
    document.getElementById('t-date').valueAsDate = new Date();

    if (data) {
      document.getElementById('t-id').value = data.id;
      document.getElementById('t-type').value = data.type;
      document.getElementById('t-amount').value = data.amount;
      document.getElementById('t-category').value = data.category;
      document.getElementById('t-date').value = data.date;
      document.getElementById('t-desc').value = data.description || '';
      document.getElementById('modal-title').textContent = 'Редактировать';
    } else {
      document.getElementById('modal-title').textContent = 'Новая транзакция';
    }
    modal.hidden = false;
  };

  const closeModal = () => { modal.hidden = true; };

  document.getElementById('btn-add').addEventListener('click', () => openModal());
  document.getElementById('btn-cancel').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  const loadData = async () => {
    const start = document.getElementById('f-start').value;
    const end   = document.getElementById('f-end').value;
    const type  = document.getElementById('f-type').value;

    const params = new URLSearchParams();
    if (start) params.append('startDate', start);
    if (end)   params.append('endDate', end);
    if (type)  params.append('type', type);

    const txRes = await fetch(`/api/transactions?${params.toString()}`);
    const transactions = await txRes.json();
    renderTable(transactions);

    const sumParams = new URLSearchParams();
    if (start) sumParams.append('startDate', start);
    if (end)   sumParams.append('endDate', end);

    const sumRes = await fetch(`/api/summary?${sumParams.toString()}`);
    const summary = await sumRes.json();
    renderSummary(summary);
  };

  const renderTable = (data) => {
    tbody.innerHTML = '';
    data.forEach(t => {
      const sign = t.type === 'income' ? '+' : '−';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${new Date(t.date).toLocaleDateString('ru-RU')}</td>
        <td>${t.type === 'income' ? '↑ Доход' : '↓ Расход'}</td>
        <td>${t.category}</td>
        <td class="amount ${t.type}">${sign}${Number(t.amount).toLocaleString('ru-RU')} ₽</td>
        <td>${t.description || '—'}</td>
        <td>
          <button class="btn-icon edit-btn" data-id='${JSON.stringify(t)}'>✎</button>
          <button class="btn-icon del-btn" data-id="${t.id}">✕</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  };

  const renderSummary = ({ balance, categories }) => {
    document.getElementById('total-income').textContent  = `${balance.totalIncome.toLocaleString('ru-RU')} ₽`;
    document.getElementById('total-expense').textContent = `${balance.totalExpense.toLocaleString('ru-RU')} ₽`;

    const diff = balance.totalIncome - balance.totalExpense;
    document.getElementById('total-balance').textContent = `${diff.toLocaleString('ru-RU')} ₽`;

    const chart = document.getElementById('chart');
    chart.innerHTML = '';

    if (categories.length === 0) {
      chart.innerHTML = '<p>Нет расходов за этот период</p>';
      return;
    }

    const max = Math.max(...categories.map(c => c.total));

    categories.forEach(c => {
      const percent = (c.total / max) * 100;
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = `
        <div class="bar-row__label">${c.category}</div>
        <div class="bar-row__track">
          <div class="bar-row__fill" style="width: ${percent}%">${c.total.toLocaleString('ru-RU')} ₽</div>
        </div>
      `;
      chart.appendChild(row);
    });
  };

  tbody.addEventListener('click', async (e) => {
    if (e.target.classList.contains('edit-btn')) {
      const data = JSON.parse(e.target.dataset.id);
      openModal(data);
    }
    if (e.target.classList.contains('del-btn')) {
      if (confirm('Удалить запись?')) {
        await fetch(`/api/transactions/${e.target.dataset.id}`, { method: 'DELETE' });
        loadData();
      }
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const amount = parseFloat(document.getElementById('t-amount').value);
    if (amount <= 0) {
      alert('Сумма должна быть больше 0');
      return;
    }

    const payload = {
      type:        document.getElementById('t-type').value,
      amount:      amount,
      category:    document.getElementById('t-category').value,
      date:        document.getElementById('t-date').value,
      description: document.getElementById('t-desc').value
    };

    const id = document.getElementById('t-id').value;
    const url    = id ? `/api/transactions/${id}` : '/api/transactions';
    const method = id ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      closeModal();
      loadData();
    } catch (err) {
      alert('Ошибка: ' + err.message);
    }
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadData();
  });

  loadData();
});