const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/transactions', (req, res) => {
  const { startDate, endDate, type } = req.query;
  let sql = 'SELECT * FROM transactions WHERE 1=1';
  const params = [];

  if (startDate) { sql += ' AND date >= ?'; params.push(startDate); }
  if (endDate)   { sql += ' AND date <= ?'; params.push(endDate); }
  if (type)      { sql += ' AND type = ?';  params.push(type); }

  sql += ' ORDER BY date DESC';

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/summary', (req, res) => {
  const { startDate, endDate } = req.query;
  let where = '';
  const params = [];

  if (startDate && endDate) {
    where = ' WHERE date >= ? AND date <= ?';
    params.push(startDate, endDate);
  }

  const balanceSql = `
    SELECT
      COALESCE(SUM(CASE WHEN type='income'  THEN amount ELSE 0 END), 0) AS totalIncome,
      COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS totalExpense
    FROM transactions${where}
  `;

  db.get(balanceSql, params, (err, balance) => {
    if (err) return res.status(500).json({ error: err.message });

    const catWhere = where ? where + ' AND type = ?' : ' WHERE type = ?';
    params.push('expense');

    const catSql = `
      SELECT category, SUM(amount) AS total
      FROM transactions${catWhere}
      GROUP BY category ORDER BY total DESC
    `;

    db.all(catSql, params, (err, categories) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ balance, categories });
    });
  });
});

app.post('/api/transactions', (req, res) => {
  const { type, amount, category, date, description } = req.body;

  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ error: 'Неверный тип' });
  }
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Сумма должна быть больше 0' });
  }
  if (!category || !date) {
    return res.status(400).json({ error: 'Заполните категорию и дату' });
  }

  const sql = `
    INSERT INTO transactions (type, amount, category, date, description)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(sql, [type, amount, category, date, description || ''], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, message: 'Добавлено' });
  });
});

app.put('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const { type, amount, category, date, description } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Сумма должна быть больше 0' });
  }

  const sql = `
    UPDATE transactions
    SET type = ?, amount = ?, category = ?, date = ?, description = ?
    WHERE id = ?
  `;

  db.run(sql, [type, amount, category, date, description || '', id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Обновлено' });
  });
});

app.delete('/api/transactions/:id', (req, res) => {
  db.run('DELETE FROM transactions WHERE id = ?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Удалено' });
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});