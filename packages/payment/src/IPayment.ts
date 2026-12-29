export interface IPayment {
  /** Nhận số tiền nguyên dương theo VND và trả về kết quả mô phỏng. */
  pay(amount: number): string;
}
