import './globals.css';
import Nav from '@/components/Nav';

export const metadata = {
  title: 'DA PA Audit',
  description: 'Bulk Domain Authority and Spam Score checker',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
