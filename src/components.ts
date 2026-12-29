// Giao diện dùng chung
export { EmptyState, HeaderBar, NavMenu, Notification, PaymentSelector, SkipLink, StatusBadge } from '@cop-store/ui';
export { Brand, Header } from './components/Header';
export { SearchBar } from './components/SearchBar';

// Tài khoản và danh mục sản phẩm
export { AccountPage, AuthPage } from './features/account/AccountPages';
export { ProductCard, ProductImage } from './features/catalog/ProductCard';
export { ProductList } from './features/catalog/ProductList';
export { Catalog, Home, ProductDetail } from './features/catalog/Storefront';
export { AboutPage, BlogPage } from './features/content/StorePages';

// Giỏ hàng, thanh toán và đơn hàng
export { Cart } from './features/cart/Cart';
export { OrderSummary, PriceBreakdown } from './features/cart/OrderSummary';
export { Checkout } from './features/checkout/Checkout';
export { OrderDetail, Orders, OrderStatusBadge } from './features/orders/Orders';

// Quản trị
export { Admin } from './features/admin/Admin';
export { ProductEditor } from './features/admin/ProductEditor';
export { RevenueChart } from './features/admin/RevenueChart';
export { UserEditor } from './features/admin/UserEditor';

// Cấu phần nghiệp vụ thanh toán
export { BankPayment, CardPayment, CashPayment, WalletPayment, type IPayment } from '@cop-store/payment';
