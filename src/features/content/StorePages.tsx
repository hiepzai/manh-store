import { ArrowRight, Headphones, Laptop, Mouse, ShieldCheck, Truck } from 'lucide-react';
import { formatAmount } from '@cop-store/payment';
import { paths } from '../../store/routes';
import { freeShippingMinimum } from '../cart/cartModel';
import { productImages } from '../catalog/catalog';

const notes = [
  { id: 'chon-laptop', title: 'Chọn laptop cho nhu cầu của bạn', image: productImages.laptop.src, category: 'laptop', icon: Laptop, description: 'Kiểm tra bộ nhớ và cổng kết nối trước khi mua. Nếu thường xuyên di chuyển, hãy ưu tiên trọng lượng, kích thước và thời lượng pin.' },
  { id: 'nghe-khong-day', title: 'Chọn tai nghe không dây', image: productImages.headphones.src, category: 'audio', icon: Headphones, description: 'So sánh độ thoải mái, thời lượng pin và khả năng kết nối với thiết bị bạn dùng mỗi ngày.' },
  { id: 'goc-lam-viec', title: 'Sắp xếp góc làm việc gọn hơn', image: productImages.keyboard.src, category: 'accessories', icon: Mouse, description: 'Đặt màn hình ngang tầm mắt, chọn bàn phím có kích thước phù hợp và chừa đủ không gian di chuột.' },
];

export function BlogPage() {
  return (
    <div className="inner-page reference-information">
      <div className="reference-page-title"><h1>Blog công nghệ</h1></div>
      <div className="reference-blog-grid">
        {notes.map(({ id, title, image, description, category, icon: Icon }) => (
          <article className="panel reference-post" key={id}>
            <img src={image} alt="" loading="lazy" />
            <div>
              <h2><Icon size={19} aria-hidden="true" /> {title}</h2>
              <p>{description}</p>
              <a className="text-link" href={`${paths.catalog}?loai=${category}`}>Xem sản phẩm <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="inner-page reference-information">
      <div className="reference-page-title"><h1>Giới thiệu Mạnh store</h1></div>
      <div className="reference-about-grid">
        <section className="panel">
          <h2><Laptop size={22} aria-hidden="true" /> Cửa hàng</h2>
          <p>Mạnh store cung cấp laptop, điện thoại, thiết bị âm thanh và phụ kiện cho công việc, học tập và giải trí.</p>
          <a className="text-link" href={paths.catalog}>Duyệt sản phẩm <ArrowRight size={16} aria-hidden="true" /></a>
        </section>
        <section className="panel">
          <h2><Truck size={22} aria-hidden="true" /> Giao hàng</h2>
          <p>Miễn phí giao hàng cho đơn từ {formatAmount(freeShippingMinimum)}. Phí giao hàng của từng đơn xuất hiện trong giỏ.</p>
          <a className="text-link" href={paths.cart}>Xem giỏ hàng <ArrowRight size={16} aria-hidden="true" /></a>
        </section>
        <section className="panel">
          <h2><ShieldCheck size={22} aria-hidden="true" /> Đặt hàng và thanh toán</h2>
          <p>Bạn có thể theo dõi trạng thái đơn trong tài khoản. Các phương thức thanh toán trên website thử nghiệm đều chạy mô phỏng.</p>
          <a className="text-link" href={paths.orders}>Theo dõi đơn hàng <ArrowRight size={16} aria-hidden="true" /></a>
        </section>
      </div>
    </div>
  );
}
