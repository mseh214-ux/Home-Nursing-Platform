import { useState } from 'react'
import logo from '../assets/logo-medcare-horizontal.webp'

const PHONE_NUMBER = '+201021323348'

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="navbar">

      <a
        href="#home"
        className="logo"
        onClick={closeMenu}
        aria-label="Medcare Home Healthcare - الرئيسية"
      >
        <img
          src={logo}
          alt="Medcare Home Healthcare - تمريض منزلي"
          width="603"
          height="168"
        />
      </a>

      <button
        type="button"
        className="menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
        aria-expanded={menuOpen}
      >
        {menuOpen ? '✕' : '☰'}
      </button>

      <nav className={menuOpen ? 'nav-links active' : 'nav-links'}>
        <a href="#home" onClick={closeMenu}>الرئيسية</a>
        <a href="#services" onClick={closeMenu}>خدماتنا</a>
        <a href="#about" onClick={closeMenu}>من نحن</a>
        <a href="#contact" onClick={closeMenu}>تواصل معنا</a>
      </nav>

      <div className="nav-actions">

        <a
          href="#booking"
          className="nav-button"
          onClick={closeMenu}
        >
          احجز الآن
        </a>

        <a
          href={`tel:${PHONE_NUMBER}`}
          className="nav-call"
          onClick={closeMenu}
          aria-label="اتصل بنا على 01021323348"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
              fill="currentColor"
            />
          </svg>
          <span>اتصل بنا</span>
        </a>

      </div>

    </header>
  )
}

export default Navbar
