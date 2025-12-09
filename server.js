const express = require("express");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001
;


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



// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(__dirname)); // Serve index.html

// Database
const db = new sqlite3.Database("./subscriptions.db");

// Create table if not exists
db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        service TEXT NOT NULL,
        message TEXT,
        date TEXT NOT NULL
    )
`);


// Handle subscription POST requests
app.post("/subscribe", (req, res) => {
    const { name, email, service, message } = req.body;
    const date = new Date().toISOString();

    const stmt = db.prepare(
        "INSERT INTO subscriptions (name, email, service, message, date) VALUES (?, ?, ?, ?, ?)"
    );

    stmt.run([name, email, service, message, date], function (err) {
        if (err) {
            console.error(err);
            return res.status(500).send("Database error");
        }
        res.send(`
            <h2>Subscription Successful</h2>
            <p>Thank you, ${name}! We will contact you shortly.</p>
            <a href="/">Back to Home</a>
        `);
    });

    stmt.finalize();
});

// View all subscribers (admin)
app.get("/admin/subscribers", (req, res) => {
    db.all("SELECT * FROM subscriptions ORDER BY id DESC", [], (err, rows) => {
        if (err) {
            return res.status(500).send("Error retrieving subscribers");
        }

        let html = "<h2>Subscriber List</h2><table border='1' cellpadding='10'>";
        html += "<tr><th>ID</th><th>Name</th><th>Email</th><th>Service</th><th>Message</th><th>Date</th></tr>";

        rows.forEach((row) => {
            html += `<tr>
                <td>${row.id}</td>
                <td>${row.name}</td>
                <td>${row.email}</td>
                <td>${row.service}</td>
                <td>${row.message}</td>
                <td>${row.date}</td>
            </tr>`;
        });

        html += "</table>";
        res.send(html);
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

