const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const axios = require("axios");
const Stripe = require("stripe");
const stripe = Stripe("YOUR_STRIPE_SECRET_KEY");
app.post("/pay", async (req, res) => {
    const { service, method, phone } = req.body;

    // Price list
    const prices = {
        ecommerce: 1200000,
        website: 600000,
        maintenance: 40000
    };

    const amount = prices[service];

    if (!amount) return res.send("Invalid service selected.");

    if (method === "mtn") {
        return payMTN(phone, amount, res);
    } 
    else if (method === "airtel") {
        return payAirtel(phone, amount, res);
    } 
    else if (method === "card") {
        return payStripe(amount, res);
    }

    res.send("Invalid payment method.");
});
async function payMTN(phone, amount, res) {
    try {
        const response = await axios.post("https://sandbox.momodeveloper.mtn.com/collection/v1_0/requesttopay", {
            amount: amount.toString(),
            currency: "UGX",
            externalId: "123456",
            payer: {
                partyIdType: "MSISDN",
                partyId: phone
            },
            payerMessage: "Summit Web Solutions",
            payeeNote: "Service Payment"
        }, {
            headers: {
                "X-Reference-Id": "123456789",
                "Ocp-Apim-Subscription-Key": "YOUR_MTN_API_KEY",
                "Content-Type": "application/json"
            }
        });

        res.send("<h2>MTN Payment Request Sent</h2><p>Please approve the payment on your phone.</p>");
    } catch (err) {
        console.error(err);
        res.send("MTN Payment Failed.");
    }
}
async function payAirtel(phone, amount, res) {
    try {
        const response = await axios.post("https://openapi.airtel.africa/merchant/v1/payments", {
            phoneNumber: phone,
            amount: amount,
            currency: "UGX",
            reference: "SummitWeb"
        }, {
            headers: {
                "X-API-Key": "YOUR_AIRTEL_API_KEY",
                "Content-Type": "application/json"
            }
        });

        res.send("<h2>Airtel Payment Sent</h2><p>Approve the payment on your Airtel line.</p>");
    } catch (err) {
        console.error(err);
        res.send("Airtel Payment Failed.");
    }
}
async function payStripe(amount, res) {
    try {
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ["card"],
            line_items: [
                {
                    price_data: {
                        currency: "ugx",
                        product_data: { name: "Summit Web Solutions Service" },
                        unit_amount: amount * 100
                    },
                    quantity: 1
                }
            ],
            mode: "payment",
            success_url: "http://localhost:3000?payment=success",
            cancel_url: "http://localhost:3000?payment=cancel"
        });

        res.redirect(session.url);
    } catch (err) {
        console.error(err);
        res.send("Stripe Payment Failed.");
    }
}
process.env.MTN_API_KEY
process.env.AIRTEL_API_KEY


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
