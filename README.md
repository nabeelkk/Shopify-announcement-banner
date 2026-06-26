# Shopify Announcement Banner App (MERN Stack)

This is a production-ready, highly attractive Shopify App built using **React Router (Remix), Node.js, Express, MongoDB, Polaris, and Liquid**.

It enables merchants to set an announcement text from a sleek Admin Dashboard. The app saves the history of announcements in a MongoDB database (audit trail) and synchronizes the announcement text with Shopify as a Shop Metafield. A Theme App Extension (App Embed block) renders the banner live on the storefront.

## Technical Architecture

```mermaid
graph TD
    subgraph Shopify Admin
        A[Polaris Dashboard] -->|Submit Text| B(Remix/Express Action)
    end
    subgraph Backend & DB
        B -->|1. Store Audit Log| C[(MongoDB Atlas)]
        B -->|2. Sync Metafield| D[Shopify GraphQL Admin API]
    end
    subgraph Storefront
        E[Liquid App Embed Block] -->|3. Read Metafield| D
        E -->|4. Float Banner| F[Online Store Pages]
    end
```

## Features

1. **Polaris Admin Dashboard**:
   - **TextField Input**: With characters limit (100) and character counter.
   - **Interactive Live Preview**: Shows the merchant exactly how the banner will float on the storefront in real-time.
   - **Audit History Log**: Uses MongoDB to fetch and display the history of past announcements in a Polaris `IndexTable` including timestamps.
2. **Shopify Metafield Synchronization**:
   - Uses the GraphQL Admin API `metafieldsSet` mutation to set the announcement text.
   - Automatically handles the registration of a **Storefront-accessible Metafield Definition** (`PUBLIC_READ`) under the `my_app` namespace and `announcement` key, guaranteeing visibility to Liquid.
3. **App Embed Block (Theme Extension)**:
   - Configured as an **App Embed Block** (`target: body`) to display on every storefront page without code-level theme editing.
   - Fully customizable settings inside the Shopify Theme Editor (Background Color, Text Color, Text Alignment, Font Size, Height/Padding, Sticky behavior, and Dismissible behavior).
   - Premium client-side JavaScript that remembers dismissal using `localStorage` and resets the dismissal state if the merchant updates the announcement text.

---

## Prerequisites

- **Node.js**: `v20.x` or `v22.x`
- **Shopify Partner Account** and a **Development Store**
- **MongoDB**: A running instance (local MongoDB Community Server or MongoDB Atlas cluster URI)

---

## Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone <your-repo-link>
   cd my-app
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root of the project (if not automatically created by Shopify CLI):
   ```env
   # MongoDB Connection String (Replace with your Atlas connection string in production)
   MONGODB_URI=mongodb://127.0.0.1:27017/shopify_announcement_app
   ```

4. **Initialize the SQLite database for session storage**:
   ```bash
   npm run setup
   ```

---

## Running Locally

1. **Start the development server**:
   ```bash
   npm run dev
   ```
   *Note: If running for the first time, Shopify CLI will ask you to log in to your Partner account, select or create an app, and choose your development store. It will automatically update the `.env` file with your `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`.*

2. **Install the App**:
   Press `P` in the terminal to open the installation page in your browser. Install the app on your development store.

3. **Configure the Storefront Extension**:
   - Open your Development Store's Theme Customizer (**Online Store** > **Themes** > **Customize**).
   - Go to **App embeds** on the left menu.
   - Find **Announcement Banner** and toggle it **ON**.
   - Customize settings like colors, font size, and layout, and click **Save**.

4. **Test the App**:
   - In the App Dashboard inside Shopify Admin, type an announcement (e.g., `"Sale 50% Off!"`) and click **Save & Sync**.
   - Navigate to your Online Store preview. You will see the announcement banner rendering live at the top!
   - View the **MongoDB Audit History** section in your dashboard to see your update logs.
