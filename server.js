const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const port = 3003;

// Add CORS middleware
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Middleware to parse form data
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Serve static files
app.use(express.static('public'));

// Initialize SQLite database
const db = new sqlite3.Database('./subscriptions.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    db.run(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        service TEXT NOT NULL,
        message TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) {
        console.error('Error creating table:', err.message);
      } else {
        console.log('Table ready.');
      }
    });
  }
});

// Route to serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Route to handle subscription form submission
app.post('/subscribe', (req, res) => {
  console.log('Form submission received:', req.body);
  
  const { name, email, service, message } = req.body;

  if (!name || !email || !service) {
    console.log('Missing fields:', { name, email, service });
    return res.status(400).json({ 
      error: 'Missing required fields.',
      received: req.body 
    });
  }

  // Insert into database
  db.run(`
    INSERT INTO subscriptions (name, email, service, message)
    VALUES (?, ?, ?, ?)
  `, [name, email, service, message || ''], (err) => {
    if (err) {
      console.error('Database error:', err.message);
      return res.status(500).json({ 
        error: 'Server error.',
        details: err.message 
      });
    }
    console.log('Insert successful');
    res.send(`
      <html>
        <body>
          <h2>Thank you for subscribing!</h2>
          <p>We will contact you soon at ${email}.</p>
          <a href="/">Go back</a>
        </body>
      </html>
    `);
  });
});

// Start the server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});