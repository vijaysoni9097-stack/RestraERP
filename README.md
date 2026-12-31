# Kavora — Restaurant Operations Desktop

Kavora is a desktop-first restaurant ERP with a shared online workspace. On macOS, the native desktop build uses a WKWebView window and starts the bundled workspace service. Counter, kitchen and cashier terminals connect to that same service over the restaurant LAN or the internet.

The UI follows the local Karivo application's visual language: forest-green navigation, warm off-white surfaces, muted gold accents and a clear, compact desktop layout. Restaurant names, menu items and workflows remain Kavora's own.

## Run on one development computer

Requirements for development: Node.js 22.12 or newer and npm. To build the native macOS app, Xcode Command Line Tools are also required.

```sh
npm install
npm run package:mac:native
open dist/Kavora.app
```

The native desktop window starts the API on port `4173` and hosts the restaurant workspace. On a new installation, register the computer with Engineer Square, then enter the five-digit activation code issued by an administrator. Internet access is required for registration and activation. Kavora verifies and stores the signed, computer-bound licence locally and can then be used offline until the licence expires. After activation, create the owner account using a phone number and a password of at least 5 characters. The phone number is the username used to sign in on this desktop and connected restaurant screens. Account credentials and workspace data are saved on the host computer.

Engineer Square receives the name, email, optional phone and restaurant name, computer name, hashed device ID, installation ID, OS, architecture, Kavora version, install date and request IP for activation and support. The app sends no restaurant orders or billing data through licensing. The owner account and business workspace remain on the restaurant host.

If the owner password is forgotten, open Kavora on the host computer and choose **Forgot password? Reset it on this computer** on the sign-in screen. Choose a password of at least 5 characters. This local recovery signs out all connected terminals; they can sign back in with the new password. The recovery action is blocked from Wi-Fi clients.

## Connect restaurant terminals

For local service, open the host computer's `http://<host-ip>:4173/?screen=kitchen` address on the kitchen display or `/?screen=billing` on a cashier screen. Installed desktop clients can connect with:

```sh
npm start -- --connect=http://<host-ip>:4173 --screen=kitchen
```

## Host the workspace on the internet

Deploy the API and static app to a server with a persistent volume, domain and HTTPS reverse proxy. The included Docker setup binds the API to localhost, keeps order data in a persistent Docker volume, and includes an Nginx example that forwards HTTPS and leaves the live event stream unbuffered:

```sh
cp .env.example .env
# Set a long private KAVORA_PASSWORD in .env before starting.
docker compose up -d --build
```

Place the service behind HTTPS before exposing it publicly. Then install the desktop client on each workstation and point it at the hosted origin:

```sh
npm start -- --connect=https://pos.example.com --screen=kitchen
```

Replace the example host and certificate paths in `deploy/nginx-kavora.conf` with your domain's values before installing that proxy configuration.

Browser screens can use `https://pos.example.com/?screen=kitchen` and `?screen=billing`. Sign in on each terminal with the workspace owner account. The current service is a single-process MVP with one shared owner login and JSON persistence; deploy one service instance with persistent storage. Staff roles, PostgreSQL, managed backups, payment processing, GST configuration and multi-outlet accounting still need implementation before production use.

To run only the local API during development, use `npm run start:server`. To package a desktop installer, use `npm run package` for the current operating system or the platform-specific commands in `package.json`.

## Engineer Square activation and downloads pipeline

The app uses the Engineer Square universal installation endpoints at `https://www.engineersquare.in/api/licensing/{register,status,activate}`. A new device is shown as pending in the Engineer Square activation admin. An administrator issues and separately supplies its five-digit code. The app binds the resulting signed licence to the installation and hashed device identity. A repeated activation request is safe to retry on that same installation.

The **Kavora desktop release** workflow in `.github/workflows/kavora-desktop-release.yml` runs on pushes to `main`, version tags, pull requests and manual dispatch. It builds a Windows x64 NSIS installer and an Apple-silicon Mac DMG from the same committed source. Native jobs check the installed Windows runtime and the mounted Mac bundle, including service startup with isolated temporary data. A separate job verifies both package identities, architectures, versions, SHA-256 checksums and sizes before saving the `Kavora-desktop-release` artifact. A manual `source_sha` input can require an exact commit, and version tags must match `package.json`.

After verification, eligible `main` runs use the same downloads-only GitHub App publisher as HisabERP and Preclinic. The publisher uploads an immutable Windows/Mac pair to `Vijaysoni9097/engineersquare-downloads` and advances only `catalogue/kavora.json`. Pull requests and tags do not publish customer downloads. Failed or superseded builds preserve the current catalogue and previous release assets. The Engineer Square website already recognizes `kavora` and revalidates catalogue requests every 60 seconds; GitHub CDN caching can add a delay. No website deployment is needed for subsequent installer releases.

The shared downloads publisher needs its Kavora source registration before first publication. The tested patch, required GitHub Actions settings and rollout order are in [the download integration guide](docs/desktop-downloads.md). Publishing remains disabled until those settings are supplied. The old `ENGINEERSQUARE_DOWNLOADS_TOKEN` personal-token secret is no longer used.

Kavora activation continues to use product ID `kavora`, the existing product admin and the server-side signing configuration. Download publishing does not require customer or activation data.

## Current screens

- Overview with service and sales summaries.
- Point of sale with menu categories, quantities, table/takeaway selection and kitchen notes.
- Dining room floor and table status.
- Reservations with arrival time, party size, confirmation and seating states.
- Kitchen queue with new, preparing and ready states.
- Bills and payments.
- Menu catalogue, inventory, purchasing, customers, staff, reports and restaurant settings.

Orders, menu items, inventory, suppliers, reservations, customers, staff and restaurant profile records are persisted on the workspace server and sync live across signed-in screens. Payments can be recorded manually as cash, UPI or card; there is no payment gateway. The initial reports and several operational summaries are illustrative. This build has one shared owner login and a single server instance, without staff roles, a relational database, configured GST invoices, accounting ledgers, recipe-based stock consumption, managed cloud backups or multi-outlet separation. The broader product blueprint follows below.

---

## Product blueprint

The longer-term goal is a complete restaurant management platform, not just a billing application. It should manage the entire business lifecycle: reservations, tables, orders, kitchen operations, billing, inventory, suppliers, staff, accounting, and business analytics.

The system should support small cafés, quick-service restaurants (QSRs), family restaurants, fine dining, cloud kitchens, food courts, and multi-outlet restaurant chains.

# **1. Overall product structure**

## **Restaurant ERP Platform**

Web dashboard · POS billing · Waiter app · Kitchen display · Owner mobile dashboard

**Front of House**

Tables, reservations, menus, orders, waiter operations

**Kitchen Operations**

KOT, KDS, preparation, dispatch, recipes

**Billing & Payments**

Invoices, GST, discounts, refunds, settlements

**Inventory & Procurement**

Stock, recipes, purchases, vendors, wastage

**Business Intelligence**

Sales, food costs, profit, outlet comparison

**Administration**

Users, permissions, outlets, configuration, audit logs

The biggest product advantage will come from connecting these modules. For example, when a waiter orders two paneer dishes, the system should send the order to the kitchen, update ingredient consumption when configured, add the items to the bill, and update sales reports when payment is completed.

# **2. Table management and floor operations**

[Touch Bistro Restaurant Point Of Sale POS Software](https://images.openai.com/static-rsc-4/7cnL9m5StCeMI5NILUJcatV_psb70FGx7713Aegi_wyeCgsRywd7PdJhuyItD0npsJyBn7Y64Vf2ms_2WeYKfAYcOoXYKoWLusE4YSM6pTBnO9kPTV8P2uXPK0Zhntje1BY3IbHqFOs7f8atTPRXTfzL2LTp9be6u-DtFKKgvEk?purpose=inline)

[Taberio – Restaurant POS, KDS & QR Ordering Platform](https://images.openai.com/static-rsc-4/4D3tTYfqgmW0jXNM098XOQtsc9FceB_x5XtYBI_WhnxG92CzxRodk3yCHH202E062yAye0gKdo5c48IVB4RCqXp5t7Fz6BVKDV2X7lsr5HrwJ4IA2bJg1Bm6ev_qRFgXmklzZtju-MpGDJHhvzeJaQjDnpdE--oFsqsbqmkw9Cc?purpose=inline)

[Restaurant | Industry | Odoo](https://images.openai.com/static-rsc-4/pim8FjBcFcACeJfQ2OQCZ8_e-mDKRACZioa1f2ZHFjnVNTZhAIzrsDMBDwB4qa-EGX_AyACpn9arlVEwVnRhhskuVNGksv3wy0E0pJtwOuDncrtKkftZNblxcSEbK_FwWiv4B9ZoOwmuVniXT47V2ckiwSgvSLM38Z3-I34LRSM?purpose=inline)

9

This should be one of your strongest modules.

### **Essential features**

- Visual restaurant floor plan with drag-and-drop table placement.
- Multiple floors, dining areas, sections, patios, and private rooms.
- Configurable table numbers, shapes, sizes, and seating capacity.
- Real-time table statuses:
  - Available
  - Reserved
  - Seated
  - Order placed
  - Preparing
  - Ready to serve
  - Bill requested
  - Payment pending
  - Cleaning
- Assign guests to tables and record party size.
- Start, pause, transfer, and close table sessions.
- Merge tables for large groups and split merged tables afterward.
- Move guests or orders between tables without losing order history.
- Assign waiters to tables or service sections.
- Track seating time, dining duration, and table turnover.
- Mark a table as unavailable for maintenance.
- Display table status across POS, waiter devices, and kitchen systems.
- Support reservations, walk-ins, and waiting lists.
- Record guest preferences and special seating requirements.
- Show estimated waiting time and notify guests when a table is ready.

### **Example workflow**

1. Host selects an available table and seats four guests.
2. Waiter opens the table and adds four covers (guests).
3. Items are ordered and routed to the relevant kitchen stations.
4. Guests request the bill; the cashier processes payment.
5. The table changes to **Cleaning**, then becomes **Available**.

**Important:** Keep table status separate from order status and payment status. A table can be occupied while the order is served, or a bill can be partially paid while guests are still dining.

# **3. POS billing and order management**

[Product | Sunpro](https://images.openai.com/static-rsc-4/p_WVcqB3uXfBmpibF4jhvrQA6g0TMNXoonqdR6zhz7aHIkh1xWl4Zc-SDF2KswqxljUWcffY3ViHaSg8BAMjP-uQ8I31KggzCEDEHXdeYCjPIIth9PzFVHwPfw0AgTH9mrCXvVyJiXBLDIYAtb7Rmt1J-39JfDuKnOYLWlSt0D4?purpose=inline)

[Orderly – Restaurant & Bar Management Software | Orderly](https://images.openai.com/static-rsc-4/eU6wkZd1AT2RBCEfrQmWUq4ZoFL6D1QPp5X88-U8GkyNxiIpRzyvIWa3xNLxd78w_ssscqqn1oEw5n8b_4duGpmkkhV7_2yGJWeN-N-2aCRGx-XqNKfLzhD5ZwNgm-T_rj1u7MdAx2PCsckXcC75fHtGOOv2b6n_AD07seM6A3I?purpose=inline)

[MacoTech | India's Best Property Management Solutions](https://images.openai.com/static-rsc-4/FKbqnmyWrXcXgj92O5e8WWjZkrhaadYVPzC3P7NNIdMEHV3CqXP3v5rJPct9BnZVSIENjwDFvPyEGCSY989SOWjkrb-vKVNARRAFgbUGteR_tBUiUcOrkPgDq8Vtdmhp0LHY7jv_B28PWP81PHup5cUUQVU99n1jq7hYfT-FEgo?purpose=inline)

10

The POS is the central transaction module. It must be fast, reliable, and easy to use during rush hours.

### **Order entry**

- Dine-in, takeaway, pickup, delivery, and drive-through order types.
- Quick item search and category-based menu navigation.
- Product images, variants, sizes, portion options, and add-ons.
- Item customizations such as spice level, sugar level, toppings, and cooking preference.
- Combo meals, meal deals, and bundled products.
- Item-level and order-level special instructions.
- Quantity editing and repeat-order shortcuts.
- Hold and resume orders.
- Save open bills and retrieve them by table, token, or order number.
- Split one order across multiple guests.
- Merge orders or transfer orders.
- Duplicate an order for repeat purchases.
- Support dine-in covers and service charges where applicable.

### **Billing**

- Automatic invoice numbering and configurable bill formats.
- Restaurant name, logo, address, GSTIN and other required invoice details.
- Item-level and invoice-level discounts.
- Coupon codes and promotional offers.
- Configurable taxes and service charges.
- Complimentary items and manager-authorized discounts.
- Partial payment and split tender.
- Cash, UPI, card, payment gateway, gift card and wallet support.
- Mixed payment methods on one bill.
- Advance payments and deposits for bookings.
- Refunds, voids, cancellations and credit notes where applicable.
- Reprint or resend receipts.
- Email, SMS or WhatsApp receipt delivery with customer consent.
- Shift-wise cashier reconciliation.
- Cash drawer opening balance and closing balance.
- Payment settlement and outstanding amount tracking.
- Audit trail for every cancelled, modified or refunded transaction.

### **Example bill**

## **RESTAURANT TAX INVOICE**

Illustrative sample only

Order

**ORD-1025**

Table

**T-05**

Guests

**4**

| Item         | Qty | Amount |
| ------------ | --- | ------ |
| Paneer Tikka | 2   | ₹500   |
| Butter Naan  | 4   | ₹200   |
| Masala Soda  | 2   | ₹160   |

Subtotal

### **₹860.00**

Illustrative tax

₹43.00

**Total payable**

# **₹903.00**

Actual taxes, invoice fields and rounding must follow the restaurant's applicable tax treatment.

### **Billing rules you should design carefully**

- Once a bill is finalized, do not silently overwrite it. Use auditable corrections, reversals, or credit notes as appropriate.
- Never treat an attempted payment as a successful payment until its status is confirmed.
- Prevent duplicate charges when a cashier retries after a network failure.
- Make invoice totals reproducible using the tax rules that applied at the time of sale.
- Separate gross sales, discounts, tax collected, refunds, and net sales in reports.

# **4. Kitchen Order Ticket (KOT) and Kitchen Display System (KDS)**

[Free Restaurant POS Software for QSR, Bakery and Food Court Outlets | FoodCourtX](https://images.openai.com/static-rsc-4/vxQFZMV9A0qt3EubS2PNRh9ZuyRcqZ0RSFX7C6VqDJ0KmRccSO5AOzHRYH1ruQQ_gdZ1oddyJ-y3NnJpOrf3EA7E__4jQ0iuzb7zB7uaivhUVbVwmDdUkskRccw9GmPugnS6ugybRxrfkluVC9_H4KYtYgqk-xMKMkrYGCNvoLo?purpose=inline)

[TM-U220B | Receipt Printers | Epson New Zealand](https://images.openai.com/static-rsc-4/nzuD_O19v6WSlBkbPH0bENm-LNVcVfmVNAecGebJkmHrspspIE4YYv5R9fYYHo56hwnk-M3qW8wub1-hJiesQGbfkwvy3wxvrKXdZXC8Zso0ewr9pmfiiEYjQ8PPi3iIZCYQ9ydSLplxwOy6iKmG3Z07JsYKuFSkp5WpglZyAYo?purpose=inline)

[Kitchen Display System Benefits | KwickPOS](https://images.openai.com/static-rsc-4/M49eoqUjgefTzbkirqN8M02iqByIBuFGMCVbfEzk4VB2iVWBP_XxUat5_RovJUyPSLAdWPPC8GTJWaq8MZYISSMCVX2YD3SETn_0T_-o-iLXlia_zggXdSeh8ZSHKlKqAbYjPwYzhZqHestcYbOuppbM8Zo8Z22mMRbnLCuMLGE?purpose=inline)

10

The kitchen module connects the waiter and cashier to the chefs.

### **Kitchen features**

- Automatically generate KOTs when orders are submitted.
- Print KOTs to configured kitchen printers.
- Display orders on kitchen screens without requiring paper.
- Route items to the correct station:
  - Hot kitchen
  - Tandoor
  - Bar and beverages
  - Bakery
  - Desserts
  - Packing counter
- Track order states: New, Accepted, Preparing, Ready, Served.
- Show order number, table, waiter, item quantities, modifiers and special instructions.
- Prioritize orders by promised time, order type and preparation time.
- Highlight overdue orders.
- Display separate preparation timers for individual items.
- Allow chefs to mark an individual item ready.
- Send notifications to waiters when food is ready.
- Support re-fire requests, missing items and rejected items with reasons.
- Reprint KOTs with duplicate-print indicators.
- Handle cancellations after KOT issuance with an auditable cancellation ticket.
- Track kitchen performance, average preparation time and delayed orders.
- Support multiple kitchen stations and multiple printers.
- Configure rush-hour priority and takeaway packing queues.

### **A critical design decision**

When an order contains a starter, main course and dessert, the system should support **course-based firing**. The starter can be prepared first, while the main course is sent to the kitchen when requested. This is particularly useful for full-service restaurants.

# **5. Menu, recipe and pricing management**

The menu should be a centralized catalog that powers the POS, kitchen, online ordering, inventory and reports.

### **Menu management**

- Categories and subcategories.
- Menu items with names, descriptions, photos and item codes.
- Variants such as regular, medium, large and family size.
- Add-ons, modifiers, extras and substitutions.
- Combo meals and bundled offers.
- Dine-in, takeaway and delivery-specific pricing.
- Multiple menus for breakfast, lunch, dinner and special events.
- Time-based availability and happy-hour pricing.
- Outlet-specific menu availability and prices.
- Daily specials and limited-time products.
- Ingredient/allergen information and dietary labels.
- Vegetarian, vegan, Jain and other configurable dietary tags.
- Mark items sold out or temporarily unavailable.
- Schedule menu price changes.
- Menu import/export using spreadsheets.
- QR-based digital menus.

### **Recipe and food-cost management**

- Recipe/BOM (bill of materials) for every prepared item.
- Ingredient quantities and units of measurement.
- Recipe yield and portion sizes.
- Sub-recipes, such as sauces, gravies and spice mixes.
- Ingredient wastage and preparation loss.
- Recipe version history.
- Theoretical food cost per dish.
- Food cost percentage and gross margin.
- Ingredient substitutions with controlled approval.
- Different recipes and ingredient costs by outlet, when needed.

Example: if one paneer tikka serving consumes 200 g paneer, 50 g curd marinade and 20 g vegetables, the recipe should calculate its expected ingredient cost using current ingredient prices.

# **6. Inventory and stock management**

[Restaurant Inventory Management System Sri Lanka | Recipe-Based Stock Control | OrderNow](https://images.openai.com/static-rsc-4/k9BIsUEft-uEoXja494tngNcC_03JUSo5EsNL_aw8vty7XlNaIcRtTkPxlKekADHuIWpAC6WdYw-eZus1cvsaxOQwr3lJpNlpdLRc3w7obXwM7v-51iLnSxKSbemEzsnUTFO-K0_GBhFLHFyI38RtEHGlB4qDP8rtkSB9vRaJOI?purpose=inline)

[Controle de estoque restaurante na prática](https://images.openai.com/static-rsc-4/VOe0eUF9d9xjmO508DUuuTXMLSIBNvOZNbEBsWULm02KfyLVc1D31gG8zf-UsXiTva8m1gqACwsK2QCnkVpoQ1bJkVcHMuaY8odWxd3RH6myEov4Fzn4Hh3HfIZbO05ZNK_rEhfT33U0ta9Yyy-FI5uwVuguRux21Ahver62jjc?purpose=inline)

[Cafe Billing Software & Coffee Shop POS System | PosBytz](https://images.openai.com/static-rsc-4/SOQKYtXF1nbaqRD2lvF25MyDv_iknfW7LK-WE0n70IPoktnQACa84ONs6awDCGjslhtjex7f70qiobL0o2ur0OIQwA_sCUNRtuegP7bmkEWI5mFL5GUB1Rua2Qqjc3329G0iynIovnYzAEzH7oG70hmKl_fSTPTxDEFYqmgZaJA?purpose=inline)

10

Inventory is one of the most important differentiators between a basic POS and a full restaurant ERP.

### **Inventory features**

- Ingredient and consumable master.
- Multiple units: kg, g, litre, ml, pieces, packets and cartons.
- Unit conversion and purchase-to-consumption conversions.
- Stock by warehouse, outlet, kitchen and storage location.
- Opening stock and stock adjustments.
- Batch and expiry-date tracking.
- FIFO or FEFO stock issuing policies, as appropriate.
- Minimum stock levels and reorder alerts.
- Daily, weekly and monthly stock counts.
- Physical versus system stock reconciliation.
- Stock transfers between outlets.
- Goods receipt and purchase invoice matching.
- Wastage, spoilage, breakage and complimentary consumption.
- Stock reservations and inventory holds.
- Vendor returns and purchase returns.
- Stock valuation using a defined costing method.
- Low-stock and expiry alerts.
- Variance analysis and stock movement audit trail.

### **Automatic stock consumption**

A good design should support two related stock figures:

- **Theoretical consumption:** what recipes say should have been used for sold items.
- **Actual consumption:** what physical stock counts and recorded movements indicate was used.

The difference helps detect over-portioning, unrecorded wastage, theft, recipe errors or incorrect stock entries.

For example, selling 100 cups of tea should calculate expected tea, milk, sugar and cup consumption based on the configured recipes. The system then compares this expected use with stock movements and physical counts.

Decide whether ingredient consumption happens when an order is confirmed, when preparation starts, or when the order is completed. The chosen approach must handle cancelled orders and re-fired dishes correctly.

# **7. Purchasing and supplier management**

### **Procurement workflow**

1. **Purchase requisition:** kitchen or store requests ingredients.
2. **Purchase order:** approved items and quantities are sent to the vendor.
3. **Goods receipt:** actual quantities, quality and expiry dates are recorded.
4. **Invoice matching:** supplier invoice is checked against order and receipt.
5. **Payment tracking:** payable amount, due date and settlement are recorded.

### **Required capabilities**

- Supplier master, contact details, GSTIN and payment terms.
- Ingredient-wise supplier price lists.
- Purchase requisitions and approval workflows.
- Purchase orders and partial deliveries.
- Goods Received Notes (GRN).
- Quality inspection and rejected quantities.
- Purchase invoices and debit/credit adjustments.
- Supplier payment history and outstanding balances.
- Purchase returns and vendor credit notes.
- Price comparison across suppliers.
- Contract pricing and minimum order quantities.
- Vendor performance and delivery tracking.
- Scheduled or recurring purchase orders.
- Integration with accounts payable.

# **8. Reservations, waiting list and customer management**

### **Reservation features**

- Table booking by date, time and party size.
- Reservation calendar and availability view.
- Walk-in queue and waiting list.
- Booking confirmation and reminders.
- Deposits and advance payments.
- No-show tracking and configurable cancellation policies.
- Special occasion notes.
- Table allocation and booking time limits.
- Reservation management for private events.
- Online booking widget for the restaurant website.
- WhatsApp, SMS or email notifications.
- Waitlist notifications when tables become available.

### **Customer CRM**

- Customer profile and contact information.
- Order and visit history.
- Average spending and visit frequency.
- Food preferences, allergies and service notes.
- Loyalty points and reward redemption.
- Customer segmentation and targeted offers.
- Birthday and anniversary campaigns with consent.
- Feedback, complaints and resolution tracking.
- Customer wallet or store credit with proper accounting controls.
- Customer lifetime value and retention reports.

Avoid making sensitive dietary or allergy information visible to every employee. Show it where needed for safe food preparation, with appropriate access controls.

# **9. Takeaway, delivery and online ordering**

The platform should support all order channels through a common order engine.

- Counter takeaway orders.
- Phone orders.
- Restaurant website ordering.
- QR-code ordering at tables.
- Self-service kiosk ordering.
- Delivery orders and pickup scheduling.
- Delivery zones, fees and minimum order amounts.
- Delivery address validation and serviceability.
- Estimated preparation and delivery times.
- Rider assignment and dispatch tracking.
- Order packing checklist.
- Delivery partner integration where supported.
- Aggregator order integration where APIs and commercial access are available.
- Channel-wise pricing and promotions.
- Online payment and cash-on-delivery configuration.
- Delivery status updates and customer notifications.
- Refund and cancellation handling.
- Channel-wise sales and commission reporting.

**Important:** Keep orders from every channel in one consistent system. Avoid separate inventory, billing and reporting systems for online orders.

# **10. Payments, finance and accounting**

A restaurant ERP should provide a financial picture of the business, not just daily sales.

### **Payment management**

- Cash, UPI, cards, wallets and supported payment gateways.
- Multiple payment methods for one invoice.
- Advance deposits and booking payments.
- Payment reconciliation and settlement reports.
- Failed, pending, reversed and refunded payment handling.
- Cashier shift opening and closing.
- Cash shortage or excess reporting.
- Tip management.
- Refund approval limits.
- Payment gateway fees and reconciliation.

### **Accounting**

- Chart of accounts and journal entries.
- Sales and purchase ledgers.
- Accounts receivable and payable.
- Cash and bank accounts.
- Supplier balances and due dates.
- Expenses and recurring expenses.
- Petty cash and employee advances.
- Fixed assets and depreciation.
- Tax ledgers and payable reports.
- Profit and loss statement.
- Balance sheet and cash-flow reporting.
- Cost-center and outlet-wise accounting.
- Bank reconciliation.
- Integration or export to accounting software.

For an India-focused product, include configurable GST treatment, applicable invoice rules, HSN/SAC where relevant, and GST reporting. Validate the actual rules with a qualified tax professional. Do not hard-code one tax rate for every restaurant or food item.

# **11. Employee and staff management**

### **Staff features**

- Employee master and contact details.
- Roles: owner, administrator, manager, cashier, waiter, chef, storekeeper and accountant.
- Shift scheduling and attendance.
- Clock-in and clock-out.
- Break tracking and overtime.
- Leave management.
- Staff meal tracking.
- Sales and upselling performance.
- Tips and tip distribution.
- Cashier accountability by shift.
- Task assignment and checklists.
- Employee permissions by outlet and department.
- Training records and onboarding.
- Payroll inputs, salary components and deductions, or integration with a payroll system.
- Audit logs for sensitive actions.

### **Permission examples**

| Role               | Typical access                                 |
| ------------------ | ---------------------------------------------- |
| Owner              | All outlets, financials, configuration         |
| Restaurant manager | Operations, staff, approvals, reports          |
| Cashier            | Billing, payments and shift reconciliation     |
| Waiter             | Assigned tables, orders and bill requests      |
| Chef               | Kitchen tickets, preparation and availability  |
| Storekeeper        | Stock, purchase receipts and transfers         |
| Accountant         | Invoices, expenses, ledgers and reconciliation |

Use permissions at both the module and action level. For example, a cashier might create a discount within a limit but need manager approval for a large discount or refund.

# **12. Reports and analytics**

[POS System for Fine Dining Establishments | Toast POS Canada](https://images.openai.com/static-rsc-4/NVM9LdE3XfPp6jbw-iBbpOsB5S1hN2ZyKXCtrNKup-Ko9Ok2FVJfiKndhzfQteiIYQ8saUbUgW79Q4S-fN4cuYt6kuCqaV0e4UY25L8Ep0L20aCBuElYcTWSKNp90_VTlzID2VRHWF4b-_2KNsg8Fg-mjeAvgXQn1rdyytdQ81U?purpose=inline)

[8 Innovative Ways to Use Your Restaurant Analytics Platform | Toast POS](https://images.openai.com/static-rsc-4/Kz6wKQoReW4kSpLR-UNcWpprr8_ihYqy63hlsBsCE4YXSdfAN8S5cavA3GXWoicPK5QRnIaBp9IhrgAJ8XRpW1dIFG8J4KB1JP7BKn-fd2WseuAsZaRDBIYRwzGTcGFqPo-4ExpzPglm3kuihu5JqCjLOJMoDSgD1XnEsekvMp4?purpose=inline)

[TableTurnr | AI Operations Command Center for Restaurants](https://images.openai.com/static-rsc-4/DKtOEddclM6Y3pxYbRnfVA_4u8kyS9bT0rjtYTtQhug4bLJcDLaudba_FSlsG8JnkMjmtZUpYyE6tMMyEZigwGWKZxkULQJdXJPRpqXT7xKfVTMQGLioI8LUa0EIsvCGtuCnLEzS7-Ex-eF4oY-qoCY5XoWm5xuq0KytwEPnECU?purpose=inline)

11

Reports should help an owner answer three questions: *How much did we sell? Where did the money go? What should we improve?*

### **Sales reports**

- Daily, weekly, monthly and annual sales.
- Sales by outlet, cashier, waiter, table and shift.
- Sales by item, category, cuisine and menu.
- Sales by channel: dine-in, takeaway, delivery.
- Gross sales, discounts, refunds, taxes and net sales.
- Payment-method breakdown.
- Hourly sales and peak periods.
- Average order value.
- Covers and average spending per guest.
- Table occupancy and turnover.
- Cancelled orders and voided bills.
- Promotions and discount effectiveness.

### **Profitability reports**

- Item-level contribution margin.
- Theoretical versus actual food cost.
- Food cost percentage.
- Gross profit by category.
- Purchase price variation.
- Waste and spoilage cost.
- Labour cost percentage.
- Outlet-wise operating expenses.
- Outlet-wise profit and loss.
- Delivery platform commissions.
- Revenue and margin trends.

### **Operational reports**

- Average order preparation time.
- Kitchen delays and backlog.
- Order-to-serve time.
- Table waiting time.
- Reservations, cancellations and no-shows.
- Stock on hand and inventory valuation.
- Low-stock and expiry alerts.
- Supplier delivery performance.
- Recipe consumption variance.
- Staff productivity and attendance.
- Customer retention and repeat visits.

### **Owner dashboard**

ILLUSTRATIVE DASHBOARD · SAMPLE FIGURES ONLY

Today's net sales

# **₹84,500**

After discounts and refunds

Orders

# **216**

All order channels

Average order value

# **₹391**

Net sales ÷ orders

Open kitchen orders

# **12**

Orders not yet completed

These are mock values for illustrating the dashboard, not live business data.

Reports should support date filters, outlet filters, drill-down into transactions, Excel/CSV exports, scheduled reports and controlled access to sensitive financial information.

# **13. Multi-outlet and franchise management**

Build the data model to support multiple outlets from the beginning, even if the first customer operates only one restaurant.

- Central company and outlet hierarchy.
- Central menu and outlet-specific overrides.
- Outlet-specific prices, tax configuration and operating hours.
- Shared or separate inventory.
- Stock transfers between locations.
- Central procurement and negotiated vendor pricing.
- Consolidated sales and financial reporting.
- Outlet comparison and performance rankings.
- Regional managers and outlet-level access.
- Central recipe standards and controlled local variations.
- Franchise fees and royalty calculations, if applicable.
- Inter-outlet accounting and stock reconciliation.
- New-outlet onboarding templates.

An outlet should not see another outlet's customer, employee or financial records unless the user's permissions allow it.

# **14. Notifications, automation and integrations**

### **Notifications**

- New order and kitchen-ready alerts.
- Delayed-order warnings.
- Low stock and near-expiry alerts.
- Reservation confirmations and reminders.
- Payment failure and reconciliation alerts.
- Large discount and refund notifications.
- Cashier shift variance alerts.
- Daily sales summary for owners.
- Supplier payment reminders.
- Failed integration alerts.

### **Integrations**

- Payment gateways and UPI providers.
- Receipt and kitchen printers.
- Barcode scanners and cash drawers.
- Customer display screens.
- SMS, email and WhatsApp Business APIs.
- Online ordering websites.
- Delivery aggregators.
- Accounting and payroll software.
- QR menu and customer feedback systems.
- Business intelligence and data export tools.

Make integrations modular. The restaurant should still be able to accept orders and print KOTs when an external delivery service or messaging API is unavailable.

# **15. Hardware and device compatibility**

A restaurant operates in a demanding physical environment, so hardware support must be part of the product specification.

- Windows POS terminals.
- Android waiter tablets and phones.
- iPads, if supported by your chosen client architecture.
- Touchscreen monitors.
- Thermal receipt printers, including supported 58 mm and 80 mm models.
- Kitchen ticket printers.
- Network and USB printers where supported.
- Cash drawers and customer displays.
- Barcode scanners for packaged products.
- Kitchen display screens.
- Network configuration and printer diagnostics.
- Offline queue and synchronization indicators.

Before promising compatibility, test the actual printer models, drivers and connection types. Not every USB or Bluetooth printer works with every browser or device.

# **16. Offline mode and reliability**

This is a major product decision, especially for restaurants with unreliable internet connections.

### **Recommended offline capabilities**

- Continue taking orders on a supported local device.
- Print local KOTs and receipts where the hardware and client architecture permit.
- Store unsynchronized transactions in an encrypted local queue.
- Synchronize automatically when connectivity returns.
- Display sync status and pending transactions.
- Prevent duplicate orders and duplicate payment submissions.
- Resolve concurrent edits to tables, menus and inventory safely.
- Back up data and provide a tested recovery procedure.

**Important:** Offline support is not simply storing an invoice in the browser. You need a transaction synchronization design, stable identifiers, conflict resolution, and safeguards against duplicate financial transactions. Do not promise offline payment confirmation when the payment provider cannot confirm it.

# **17. Administration, security and compliance**

These capabilities are essential for a commercial ERP.

- Company, outlet, currency, language and timezone settings.
- Role-based access control and least-privilege permissions.
- Multi-factor authentication for privileged users.
- Secure password handling and session management.
- Encryption in transit and at rest.
- Audit logs for bills, payments, discounts, stock and settings.
- Configurable approval workflows.
- Automatic backups and restoration testing.
- Data export and customer data deletion workflows where legally appropriate.
- Session expiry and device management.
- API authentication, rate limiting and webhook verification.
- Monitoring, error logging and incident alerts.
- Data retention and privacy controls.
- Separate development, testing and production environments.
- Tenant isolation for a cloud-based SaaS product.
- Secure software updates and release rollback.

Use a proper audit trail for financial events. A record of who changed what, when, and why is far more valuable than simply storing the latest value.

# **18. Advanced features for later releases**

Once the core restaurant workflows are reliable, consider these premium capabilities:

- AI-based sales and ingredient demand forecasting.
- Automated purchase suggestions based on forecast demand and lead times.
- Menu engineering that classifies items by popularity and profitability.
- Suggested pricing based on costs and configured margin targets.
- Natural-language business questions, such as “Which items had the highest food cost this month?”
- Customer segmentation and targeted loyalty campaigns.
- Intelligent scheduling based on expected covers.
- Kitchen bottleneck analysis.
- Computer vision for inventory counting, if practical and privacy-compliant.
- Voice-assisted order entry.
- Self-service kiosks and customer-facing ordering.
- Franchise benchmarking.
- Catering, banquets and event management.
- Multi-brand and shared-kitchen operations.
- Advanced recipe nutrition and allergen management.
- Sustainability and food-waste reporting.

Treat AI as an assistive feature, not as a substitute for accurate accounting, inventory or transactional logic.

# **19. Suggested technical architecture**

For a cloud-based, multi-outlet ERP, a reasonable starting architecture is:

**User interfaces**

Admin web · POS · Waiter app · Kitchen display

**Application API**

Authentication · Permissions · Business rules · Validation

**Transactional database**

Orders, bills, stock, accounting

**Realtime events**

Table and kitchen updates

**File storage**

Images, exports, backups

**Background jobs**

Notifications, reports, sync

**External services**

Payments · Messaging · Delivery partners · Accounting integrations

### **Suggested engineering principles**

- Use a relational database such as PostgreSQL for transactional data.
- Use database transactions for order creation, payment recording and inventory movements.
- Use WebSockets or a similar realtime mechanism for table and kitchen updates.
- Use a background job queue for non-critical work such as notifications and report generation.
- Keep business rules in the backend rather than duplicating them across devices.
- Use idempotency keys for order submission and payment processing.
- Use an outbox or reliable event-delivery pattern for cross-module updates.
- Maintain immutable financial event history where appropriate.
- Use database migrations, automated tests and CI/CD.
- Design tenant and outlet boundaries explicitly.
- Keep analytics workloads from slowing down active POS transactions.
- Define monitoring, backup, disaster recovery and retention policies.

You do not need microservices from day one. A well-structured modular monolith is often simpler to build and operate initially, while preserving the option to split out services when scale or team ownership justifies it.

# **20. Product development roadmap**

My recommendation is to build the ERP in phases. Trying to deliver every feature in the first release will delay launch and make it harder to validate the core workflows with actual restaurants.

## **Phase 1**

MVP

**Core restaurant operations**

- Login, roles and outlet setup.
- Menu and pricing management.
- Table layout and table status.
- POS, dine-in, takeaway and basic delivery orders.
- KOT printing and kitchen order status.
- Billing, split payments and refunds.
- Basic stock, recipes and purchase entry.
- Daily sales, cashier closing and audit logs.

Launch essentials

## **Phase 2**

Operations

**Inventory and customer workflows**

- Full recipes and theoretical consumption.
- Supplier purchasing, GRN and stock transfers.
- Reservations and waiting list.
- Customer CRM and loyalty.
- Kitchen display system and service timing.
- Expenses, supplier balances and financial reports.
- Online ordering, QR ordering and messaging integration.

## **Phase 3**

Enterprise

**Scale and advanced capabilities**

- Multi-outlet and franchise management.
- Advanced accounting and tax reports.
- Delivery platform integrations.
- Offline synchronization.
- Forecasting, menu profitability and AI insights.
- Advanced workforce management.
- Central procurement and outlet benchmarking.

## **21. Core database entities to plan from day one**

Your developer should establish a consistent data model before implementing the POS.

| Domain           | Core entities                                               |
| ---------------- | ----------------------------------------------------------- |
| Organization     | Company, Tenant, Outlet, User, Role, Permission             |
| Floor management | Floor, Section, Table, Reservation, TableSession            |
| Menu             | Category, MenuItem, Variant, Modifier, MenuPrice, Recipe    |
| Ordering         | Order, OrderItem, OrderModifier, KOT, KitchenStation        |
| Billing          | Invoice, InvoiceLine, TaxLine, Discount, Payment, Refund    |
| Inventory        | Ingredient, StockLocation, StockMovement, StockCount, Batch |
| Procurement      | Supplier, PurchaseOrder, GoodsReceipt, PurchaseInvoice      |
| Customers        | Customer, LoyaltyAccount, RewardTransaction, Feedback       |
| Workforce        | Employee, Shift, Attendance, Approval                       |
| Finance          | Account, JournalEntry, Expense, SupplierPayment             |
| Platform         | AuditLog, Notification, Integration, SyncEvent              |

Some important relationships:

- A restaurant table can have many table sessions over time.
- A table session can have one or more orders.
- An order can generate multiple kitchen tickets.
- An invoice can contain multiple payment records.
- An ingredient can be used by multiple recipes.
- Every stock movement should reference its reason and source transaction.
- Every financial record should be linked to the appropriate company and outlet.

These relationships prevent problems when guests split bills, orders move between tables, or several outlets share inventory.

## **22. Acceptance tests before launching**

Do not consider the system ready simply because the screens work. Test real restaurant scenarios end to end.

## **Release-readiness checklist**

0 of 9

**Dine-in workflow**

Seat guests, add items, issue KOTs, serve items, split the bill and release the table.

**Kitchen cancellation**

Cancel an item after the KOT is issued and verify kitchen notification, stock handling and audit history.

**Payment retry**

Simulate a network timeout during payment and verify that retrying does not charge twice.

**Concurrent ordering**

Two waiters update orders during a rush and verify that no items or changes are lost.

**Inventory reconciliation**

Receive stock, sell recipe-based items, record wastage and compare theoretical with physical stock.

**Refund and tax**

Refund a completed bill and verify the accounting, tax, payment and sales reports.

**Internet outage**

Disconnect a supported device, test permitted offline operations and confirm safe synchronization afterward.

**Outlet security**

Verify that an employee cannot access another outlet's data without permission.

**Backup restoration**

Restore a backup into a test environment and verify orders, bills, stock and audit records.

Copy checklist

## **23. Commercial model for EngineerSquare**

For a commercial product, consider offering different editions instead of charging every restaurant for features it does not use.

[Kekasir.id - Solusi Kasir Pintar & Manajemen Bisnis Terlengkap](https://images.openai.com/static-rsc-4/ub9Sm1ky0sH0rQbzA6VLLCGIq_bB88Aa9aQ9YVZXZ43_Yw1LLCIcrPdf4_ehSBeTKo1ztb13JLaKwRzmAlN9FrtZQmFjpgl8UAAAAE9DY3_UiRIkVxJITqXq3_SnUDIRTXbgyZ9ky8W-N3IKdEGm-KBHtsnaMBY7T74QzTfJc98?purpose=inline)

**Starter**

Single outlet, POS, tables, billing, KOT, basic menu and daily reports.

Target: cafés, small restaurants and food stalls.

[Accueil - Restaurants Crocodile](https://images.openai.com/static-rsc-4/PK_XaccgO41hpfsnrNh4w6IbZrU1-4RFC3YS2DN2YLatx0E7qZTyLLFzisG0t5biPBnhn_wMmpvFQn_tQIYAVEqfhzjq9A5oAYUamPCt8aql33sJknVB4FOr_NU4aSgA9uSbhQgZVu0tBWrFFly-tgK175VdLTafQTQ_DWYzAK0?purpose=inline)

**Professional**

Inventory, recipes, purchasing, customer loyalty, reservations, kitchen display and detailed reports.

Target: established restaurants with kitchen and inventory needs.

[Restaurant Chain Management System Sri Lanka | Franchise Restaurant Software | OrderNow](https://images.openai.com/static-rsc-4/B-8DLQFoWaE2tC1RgB2Z03lGsS_w4eTEYLWdK2sGCUdugdFGyHQ2Adj9qymfgFnYUomQ_NEzhdiV9cisyQ1HsZ8Btkqr--dWKdrHEPOVzM3V3mLT1l0p2aVLSpXK7GNJaKcna3vBV85bsuf700zfiHwO1BLEE4MfQjsJ_06RURQ?purpose=inline)

**Enterprise**

Multiple outlets, centralized controls, consolidated reporting, advanced permissions, integrations and forecasting.

Target: restaurant groups, chains and franchises.

Possible revenue models include monthly or annual subscriptions per outlet, one-time installation charges for on-premises deployments, paid hardware setup, premium integrations and support plans. Validate pricing with prospective restaurant owners before finalizing it.

## **My final recommendation**

Build the product around five non-negotiable foundations:

1. **Fast, dependable POS and billing.**
2. **Visual table management connected to order and kitchen status.**
3. **Accurate inventory and recipe costing.**
4. **Reliable financial records and audit trails.**
5. **A multi-outlet-ready architecture with strong access controls.**

These foundations will make the system a genuine restaurant ERP rather than just another billing tool. The first release targets one restaurant with dine-in tables, takeaway orders, a cashier counter and a kitchen display connected to a shared internet-hosted workspace. The local network remains available for service terminals, with multi-outlet operations planned after the single-outlet workflows are dependable.
