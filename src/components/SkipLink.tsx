export function SkipLink() {
  return (
    <a className="skip-link" href="#main-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
    }}>Đến nội dung chính</a>
  );
}
