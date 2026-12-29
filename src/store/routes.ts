export const paths = {
  home: '#/',
  catalog: '#/san-pham',
  cart: '#/gio-hang',
  checkout: '#/thanh-toan',
  orders: '#/don-hang',
  login: '#/dang-nhap',
  register: '#/dang-ky',
  account: '#/tai-khoan',
  blog: '#/blog',
  about: '#/gioi-thieu',
  admin: '#/quan-tri',
  adminProducts: '#/quan-tri/san-pham',
  adminOrders: '#/quan-tri/don-hang',
  adminCustomers: '#/quan-tri/khach-hang',
};

export function productPath(id: string) { return `${paths.catalog}/${id}`; }
export function orderPath(id: string) { return `${paths.orders}/${id}`; }
export function loginPath(next: string) { return `${paths.login}?${new URLSearchParams({ tiep: next })}`; }
