
# ============================================================
# DASHBOARD ANALITIK PESANAN 99 CLOTH
# Theme: Blue - White - Pink
# ============================================================

import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import io

# ------------------------------------------------------------
# 1. PAGE CONFIGURATION
# ------------------------------------------------------------

st.set_page_config(
    page_title="Dashboard Analitik 99 Cloth",
    page_icon="📊",
    layout="wide"
)

# ------------------------------------------------------------
# 2. COLOR PALETTE
# ------------------------------------------------------------

BLUE = "#78AEE8"
PINK = "#F2B8D0"
LIGHT_BLUE = "#A9C9EC"
DARK_PINK = "#E9A4C2"
PALE_BLUE = "#C6DDF5"
PALE_PINK = "#F5C9DC"

TEXT = "#34445A"
BACKGROUND = "#F7F9FC"
WHITE = "#FFFFFF"

CHART_COLORS = [
    BLUE, PINK, LIGHT_BLUE,
    DARK_PINK, PALE_BLUE, PALE_PINK
]

# ------------------------------------------------------------
# 3. CUSTOM CSS
# ------------------------------------------------------------

st.markdown("""
<style>

/* Main background */
.stApp {
    background-color: #F7F9FC;
    color: #34445A;
}

/* Main content */
.block-container {
    padding-top: 2rem;
    padding-bottom: 2rem;
}

/* Sidebar */
[data-testid="stSidebar"] {
    background-color: #EAF3FC;
    border-right: 1px solid #DCE8F5;
}

/* Sidebar text */
[data-testid="stSidebar"] * {
    color: #34445A;
}

/* Headings */
h1, h2, h3 {
    color: #34445A !important;
    font-weight: 700;
}

/* Paragraph */
p {
    color: #52647A;
}

/* Metric cards */
[data-testid="stMetric"] {
    background-color: #FFFFFF;
    border: 1px solid #F2B8D0;
    padding: 18px;
    border-radius: 14px;
    box-shadow: 0 2px 8px rgba(120, 174, 232, 0.08);
}

/* Metric label */
[data-testid="stMetricLabel"] {
    color: #64748B;
}

/* Metric value */
[data-testid="stMetricValue"] {
    color: #34445A;
    font-weight: 700;
}

/* Info and warning */
[data-testid="stAlert"] {
    border-radius: 12px;
}

/* Buttons */
.stButton button,
.stDownloadButton button {
    background-color: #78AEE8;
    color: white;
    border: none;
    border-radius: 9px;
    font-weight: 600;
}

/* Button hover */
.stButton button:hover,
.stDownloadButton button:hover {
    background-color: #5D98D6;
    color: white;
}

/* File uploader */
[data-testid="stFileUploader"] {
    background-color: #FFFFFF;
    border: 1px dashed #78AEE8;
    border-radius: 12px;
    padding: 8px;
}

/* Dataframe */
[data-testid="stDataFrame"] {
    border: 1px solid #DCE8F5;
    border-radius: 10px;
}

/* Divider */
hr {
    border-color: #E3EAF3;
}

</style>
""", unsafe_allow_html=True)

# ------------------------------------------------------------
# 4. DASHBOARD HEADER
# ------------------------------------------------------------

st.title("📊 Dashboard Analitik Pesanan 99 Cloth")

st.caption(
    "Dashboard analitik berbasis data pesanan untuk membantu "
    "pemantauan transaksi, produk, dan ketepatan waktu penyelesaian."
)

st.info(
    "Catatan: Project Plan menyebut pengujian MVP menggunakan data sintetis. "
    "Beri label yang sesuai pada data yang diunggah. Hindari mengunggah "
    "nama atau data pribadi pelanggan."
)

# ------------------------------------------------------------
# 5. FILE UPLOAD
# ------------------------------------------------------------

with st.sidebar:

    st.header("📂 Unggah Data")

    order_file = st.file_uploader(
        "File order_final.csv",
        type=["csv"],
        key="orders"
    )

    item_file = st.file_uploader(
        "File order_item_final.csv",
        type=["csv"],
        key="items"
    )

# Stop dashboard if files are missing

if order_file is None or item_file is None:

    st.warning(
        "Silakan unggah kedua file CSV untuk menampilkan dashboard."
    )

    st.markdown("""
    **Format file yang dibutuhkan**

    - `order_final.csv`: minimal `order_id`, `order_date`, dan `total_payment`.
    - `order_item_final.csv`: minimal `order_id`, `product_type`, dan `quantity`.
    """)

    st.stop()

# ------------------------------------------------------------
# 6. LOAD DATA
# ------------------------------------------------------------

@st.cache_data
def load_data(order_bytes, item_bytes):

    orders = pd.read_csv(io.BytesIO(order_bytes))
    items = pd.read_csv(io.BytesIO(item_bytes))

    orders["order_date"] = pd.to_datetime(
        orders["order_date"],
        errors="coerce"
    )

    for col in ["completion_date", "deadline"]:

        if col in orders.columns:

            orders[col] = pd.to_datetime(
                orders[col],
                errors="coerce"
            )

    for col in ["total_payment"]:

        if col in orders.columns:

            orders[col] = pd.to_numeric(
                orders[col],
                errors="coerce"
            )

    for col in ["quantity", "subtotal"]:

        if col in items.columns:

            items[col] = pd.to_numeric(
                items[col],
                errors="coerce"
            )

    return orders, items


try:

    orders, items = load_data(
        order_file.getvalue(),
        item_file.getvalue()
    )

except Exception as e:

    st.error(f"File tidak dapat dibaca: {e}")
    st.stop()

# ------------------------------------------------------------
# 7. VALIDATE DATA
# ------------------------------------------------------------

required_orders = {
    "order_id",
    "order_date",
    "total_payment"
}

required_items = {
    "order_id",
    "product_type",
    "quantity"
}

if not required_orders.issubset(orders.columns):

    st.error(
        f"Kolom order wajib tidak lengkap: "
        f"{sorted(required_orders - set(orders.columns))}"
    )

    st.stop()

if not required_items.issubset(items.columns):

    st.error(
        f"Kolom item wajib tidak lengkap: "
        f"{sorted(required_items - set(items.columns))}"
    )

    st.stop()

orders = orders.dropna(
    subset=["order_id", "order_date"]
).copy()

items = items.dropna(
    subset=["order_id", "product_type"]
).copy()

orders["order_year"] = orders["order_date"].dt.year
orders["order_month"] = orders["order_date"].dt.month

# ------------------------------------------------------------
# 8. FILTER DATA
# ------------------------------------------------------------

with st.sidebar:

    st.divider()

    st.header("🔎 Filter Data")

    years = sorted(
        orders["order_year"].dropna().unique().tolist()
    )

    selected_years = st.multiselect(
        "Tahun",
        years,
        default=years
    )

    products = sorted(
        items["product_type"].dropna().astype(str).unique().tolist()
    )

    selected_products = st.multiselect(
        "Jenis produk",
        products,
        default=products
    )

    punctuality_options = (
        sorted(
            orders["status_ketepatan"]
            .dropna()
            .astype(str)
            .unique()
            .tolist()
        )
        if "status_ketepatan" in orders.columns
        else []
    )

    selected_punctuality = st.multiselect(
        "Ketepatan waktu",
        punctuality_options,
        default=punctuality_options
    )

    customer_options = (
        sorted(
            orders["tipe_customer"]
            .dropna()
            .astype(str)
            .unique()
            .tolist()
        )
        if "tipe_customer" in orders.columns
        else []
    )

    selected_customers = st.multiselect(
        "Tipe pelanggan",
        customer_options,
        default=customer_options
    )

# Filter orders

filtered_orders = orders[
    orders["order_year"].isin(selected_years)
].copy()

if selected_punctuality and "status_ketepatan" in filtered_orders.columns:

    filtered_orders = filtered_orders[
        filtered_orders["status_ketepatan"]
        .astype(str)
        .isin(selected_punctuality)
    ]

if selected_customers and "tipe_customer" in filtered_orders.columns:

    filtered_orders = filtered_orders[
        filtered_orders["tipe_customer"]
        .astype(str)
        .isin(selected_customers)
    ]

# Filter items

filtered_items = items[
    items["order_id"].isin(filtered_orders["order_id"])
].copy()

if selected_products:

    filtered_items = filtered_items[
        filtered_items["product_type"]
        .astype(str)
        .isin(selected_products)
    ]

# Match orders with selected products

eligible_ids = filtered_items["order_id"].dropna().unique()

filtered_orders = filtered_orders[
    filtered_orders["order_id"].isin(eligible_ids)
].copy()

# ------------------------------------------------------------
# 9. KEY PERFORMANCE INDICATORS
# ------------------------------------------------------------

total_orders = filtered_orders["order_id"].nunique()

total_revenue = (
    filtered_orders.drop_duplicates("order_id")["total_payment"].sum()
)

avg_order_value = (
    filtered_orders.drop_duplicates("order_id")["total_payment"].mean()
    if total_orders
    else 0
)

total_qty = (
    filtered_items["quantity"].sum()
    if "quantity" in filtered_items.columns
    else 0
)

st.subheader("📌 Ringkasan Kinerja Pesanan")

c1, c2, c3, c4 = st.columns(4)

c1.metric(
    "Total Pesanan",
    f"{total_orders:,}"
)

c2.metric(
    "Total Nilai Transaksi",
    f"Rp{total_revenue:,.0f}"
)

c3.metric(
    "Rata-rata Nilai per Pesanan",
    f"Rp{avg_order_value:,.0f}"
)

c4.metric(
    "Total Kuantitas Produk",
    f"{total_qty:,.0f}"
)

st.divider()

# ------------------------------------------------------------
# 10. CHART 1 - ORDERS PER MONTH
# ------------------------------------------------------------

st.subheader("📈 Analisis Pesanan")

left, right = st.columns(2)

with left:

    st.markdown("#### Pesanan per Bulan")

    monthly = (
        filtered_orders.groupby(
            filtered_orders["order_date"].dt.to_period("M")
        )["order_id"]
        .nunique()
        .rename("jumlah_pesanan")
        .reset_index()
    )

    if not monthly.empty:

        monthly["periode"] = monthly["order_date"].astype(str)

        fig = px.line(
            monthly,
            x="periode",
            y="jumlah_pesanan",
            markers=True
        )

        fig.update_traces(
            line=dict(
                color=BLUE,
                width=3
            ),
            marker=dict(
                color=PINK,
                size=8
            )
        )

        fig.update_layout(
            template="plotly_white",
            plot_bgcolor=WHITE,
            paper_bgcolor=WHITE,
            font_color=TEXT,
            xaxis_title="Bulan",
            yaxis_title="Jumlah Pesanan",
            hovermode="x unified"
        )

        st.plotly_chart(
            fig,
            use_container_width=True
        )

    else:

        st.info("Tidak ada data pesanan untuk filter yang dipilih.")

# ------------------------------------------------------------
# 11. CHART 2 - PRODUCT QUANTITY
# ------------------------------------------------------------

with right:

    st.markdown("#### Kuantitas Berdasarkan Jenis Produk")

    product_summary = (
        filtered_items.groupby("product_type")["quantity"]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
    )

    if not product_summary.empty:

        fig = px.bar(
            product_summary,
            x="product_type",
            y="quantity",
            color="product_type",
            color_discrete_sequence=CHART_COLORS
        )

        fig.update_layout(
            template="plotly_white",
            plot_bgcolor=WHITE,
            paper_bgcolor=WHITE,
            font_color=TEXT,
            xaxis_title="Jenis Produk",
            yaxis_title="Total Kuantitas",
            showlegend=False
        )

        fig.update_traces(
            marker_line_width=0
        )

        st.plotly_chart(
            fig,
            use_container_width=True
        )

    else:

        st.info("Tidak ada data produk untuk filter yang dipilih.")

# ------------------------------------------------------------
# 12. CHART 3 - PUNCTUALITY
# ------------------------------------------------------------

left, right = st.columns(2)

with left:

    st.markdown("#### Ketepatan Waktu Penyelesaian")

    if "status_ketepatan" in filtered_orders.columns:

        punctuality = (
            filtered_orders["status_ketepatan"]
            .value_counts()
            .reset_index()
        )

        punctuality.columns = [
            "status",
            "jumlah"
        ]

        if not punctuality.empty:

            fig = px.bar(
                punctuality,
                x="status",
                y="jumlah",
                color="status",
                color_discrete_sequence=[
                    BLUE,
                    PINK,
                    LIGHT_BLUE,
                    DARK_PINK
                ]
            )

            fig.update_layout(
                template="plotly_white",
                plot_bgcolor=WHITE,
                paper_bgcolor=WHITE,
                font_color=TEXT,
                xaxis_title="Status Ketepatan",
                yaxis_title="Jumlah Pesanan",
                showlegend=False
            )

            st.plotly_chart(
                fig,
                use_container_width=True
            )

        else:

            st.info("Tidak ada data ketepatan waktu.")

    else:

        st.caption("Kolom status_ketepatan tidak tersedia.")

# ------------------------------------------------------------
# 13. CHART 4 - REVENUE PER YEAR
# ------------------------------------------------------------

with right:

    st.markdown("#### Nilai Transaksi per Tahun")

    yearly = (
        filtered_orders.drop_duplicates("order_id")
        .groupby("order_year")["total_payment"]
        .sum()
        .reset_index()
    )

    if not yearly.empty:

        yearly["order_year"] = yearly["order_year"].astype(str)

        fig = px.bar(
            yearly,
            x="order_year",
            y="total_payment",
            color="order_year",
            color_discrete_sequence=CHART_COLORS
        )

        fig.update_layout(
            template="plotly_white",
            plot_bgcolor=WHITE,
            paper_bgcolor=WHITE,
            font_color=TEXT,
            xaxis_title="Tahun",
            yaxis_title="Nilai Transaksi (Rp)",
            showlegend=False
        )

        fig.update_yaxes(
            tickformat=",.0f"
        )

        st.plotly_chart(
            fig,
            use_container_width=True
        )

    else:

        st.info("Tidak ada data transaksi untuk filter yang dipilih.")

# ------------------------------------------------------------
# 14. ORDER SUMMARY TABLE
# ------------------------------------------------------------

st.divider()

st.subheader("📋 Ringkasan Data Pesanan")

display_cols = [
    c for c in [
        "order_id",
        "order_date",
        "customer_name",
        "total_payment",
        "deadline",
        "completion_date",
        "status",
        "status_ketepatan"
    ]
    if c in filtered_orders.columns
]

if not filtered_orders.empty:

    st.dataframe(
        filtered_orders[display_cols],
        use_container_width=True,
        hide_index=True
    )

    # Download filtered order data

    csv = filtered_orders[display_cols].to_csv(
        index=False
    ).encode("utf-8")

    st.download_button(
        label="⬇️ Unduh Rekap Pesanan (CSV)",
        data=csv,
        file_name="rekap_pesanan_99cloth.csv",
        mime="text/csv"
    )

else:

    st.info("Tidak ada data pesanan untuk ditampilkan.")

# ------------------------------------------------------------
# 15. FOOTER
# ------------------------------------------------------------

st.divider()

st.caption(
    "Dashboard Analitik Pesanan 99 Cloth | "
    "Data Science Capstone Project"
)

st.caption(
    "Interpretasi hasil perlu mempertimbangkan cakupan periode, "
    "status data (asli/sintetis), kelengkapan catatan, dan keterbatasan "
    "bahwa data historis selesai tidak selalu mewakili antrean pesanan aktif."
)