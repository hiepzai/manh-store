import { useState, type FormEvent } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { api, errorText } from '../../store/api';
import { paths } from '../../store/routes';
import { categories, productImage, productImages, type Product } from '../catalog/catalog';

function readImage(file: File): Promise<string> {
  if (file.size > 1024 * 1024) return Promise.reject(new Error('Mỗi ảnh tải lên tối đa 1 MB.'));
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return Promise.reject(new Error('Chọn ảnh JPG, PNG hoặc WebP.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

export function ProductEditor({ product, onSaved }: { product?: Product; onSaved: () => void }) {
  const currentUpload = Boolean(product?.image.startsWith('/api/media/'));
  const [customImage, setCustomImage] = useState(Boolean(product && !currentUpload && !Object.hasOwn(productImages, product.image)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const lines = String(fields.get('specs') || '').split('\n').map((line) => line.trim()).filter(Boolean);
    const specs = lines.map((line) => {
      const divider = line.indexOf(':');
      return divider < 0 ? [line, ''] : [line.slice(0, divider).trim(), line.slice(divider + 1).trim()];
    });
    if (specs.some(([name, value]) => !name || !value)) {
      setError('Mỗi thông số cần có tên và giá trị, phân cách bằng dấu hai chấm.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const mainUpload = fields.get('mainUpload');
      const galleryFiles = fields.getAll('galleryUpload').filter((file): file is File => file instanceof File && file.size > 0);
      if (galleryFiles.length > 4) throw new Error('Chọn tối đa 4 ảnh phụ.');
      const storedImage = fields.get('image') === 'current' ? product?.image : fields.get(customImage ? 'imageUrl' : 'image');
      const image = mainUpload instanceof File && mainUpload.size > 0 ? await readImage(mainUpload) : storedImage;
      const gallery = galleryFiles.length ? await Promise.all(galleryFiles.map(readImage)) : fields.has('clearGallery') ? [] : product?.gallery ?? [];
      await api(product ? `/admin/products/${product.id}` : '/admin/products', product ? 'PUT' : 'POST', {
        name: fields.get('name'),
        category: fields.get('category'),
        image,
        gallery,
        description: fields.get('description'),
        price: Number(fields.get('price')),
        stock: Number(fields.get('stock')),
        active: fields.has('active'),
        specs,
        version: product?.version,
      });
      onSaved();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a className="text-link back-link" href={paths.adminProducts}><ArrowLeft size={16} aria-hidden="true" /> Danh sách sản phẩm</a>
      <div className="admin-heading"><h1>{product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}</h1>{product && <p>{product.name}</p>}</div>
      <form className="panel admin-editor" onSubmit={submit}>
        <div className="form-grid">
          <label>Tên sản phẩm<input name="name" required maxLength={100} defaultValue={product?.name} /></label>
          <label>Danh mục<select name="category" defaultValue={product?.category ?? 'laptop'}>{Object.entries(categories).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label>Giá bán (₫)<input name="price" type="number" min={1} max={1000000000} required defaultValue={product?.price} /></label>
          <label>Tồn kho<input name="stock" type="number" min={0} max={100000} required defaultValue={product?.stock ?? 0} /></label>
          <label className="full-field">Ảnh sản phẩm
            <select name="image" defaultValue={currentUpload ? 'current' : customImage ? 'custom' : product?.image ?? 'laptop'} onChange={(event) => setCustomImage(event.target.value === 'custom')}>
              {currentUpload && <option value="current">Ảnh đã tải lên</option>}
              {Object.entries(productImages).map(([key, image]) => <option key={key} value={key}>{image.name}</option>)}
              <option value="custom">Liên kết ảnh HTTPS</option>
            </select>
          </label>
          {customImage && <label className="full-field">Liên kết ảnh<input name="imageUrl" type="url" maxLength={600} placeholder="https://…" defaultValue={product && !Object.hasOwn(productImages, product.image) && !currentUpload ? product.image : ''} /></label>}
          <label className="full-field">Tải ảnh chính lên<input name="mainUpload" type="file" accept="image/jpeg,image/png,image/webp" /><small>Ảnh đã tải lên sẽ thay thế lựa chọn ảnh chính.</small></label>
          <label className="full-field">Tải ảnh phụ<input name="galleryUpload" type="file" accept="image/jpeg,image/png,image/webp" multiple /><small>Tối đa 4 ảnh. Ảnh mới thay thế bộ ảnh phụ hiện có.</small></label>
          {product && product.gallery.length > 0 && <div className="full-field">
            <div className="reference-editor-thumbnails">{product.gallery.map((image, index) => <img key={image + index} src={productImage(image)} alt={`Ảnh phụ ${index + 1}`} />)}</div>
            <label className="check-field"><input name="clearGallery" type="checkbox" /> Xóa bộ ảnh phụ hiện có</label>
          </div>}
          <label className="full-field">Mô tả sản phẩm<textarea name="description" rows={4} required maxLength={1400} defaultValue={product?.description} /></label>
          <label className="full-field">Thông số <textarea name="specs" rows={4} maxLength={3800} placeholder="Màn hình: 14 inch IPS" defaultValue={product?.specs.map((pair) => pair.join(': ')).join('\n')} /><small>Mỗi dòng theo mẫu “Tên: giá trị”.</small></label>
          <label className="check-field full-field"><input name="active" type="checkbox" defaultChecked={product?.active ?? true} /> Hiển thị tại cửa hàng</label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="editor-actions">
          <a className="button button-secondary" href={paths.adminProducts}>Quay lại</a>
          <button className="button button-primary" disabled={busy}><Save size={17} aria-hidden="true" /> {busy ? 'Đang lưu…' : 'Lưu sản phẩm'}</button>
        </div>
      </form>
    </>
  );
}
