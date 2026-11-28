import Logo from './components/Logo';

export default function App() {
  return (
    <div>
      <header className="to-header">
        <Logo />
      </header>
      <main style={{ padding: '1.5rem' }}>
        <span className="to-badge-green">Step 4.1 Complete</span>
      </main>
    </div>
  );
}