import { useEffect, useMemo, useState } from 'react'
import './App.css'

const PRODUCTS_API = 'https://dummyjson.com/products?limit=30'

function formatPrice(price) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price)
}

function App() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState('featured')
  const [cart, setCart] = useState({})
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      try {
        const response = await fetch(PRODUCTS_API, { signal: controller.signal })

        if (!response.ok) {
          throw new Error(`The product service returned ${response.status}.`)
        }

        const data = await response.json()

        if (!Array.isArray(data.products)) {
          throw new Error('The product service returned an unexpected response.')
        }

        const productsFromApi = data.products.map((product) => ({
          ...product,
          image: product.thumbnail || product.images?.[0],
          rating: {
            rate: typeof product.rating === 'number'
              ? product.rating
              : product.rating?.rate ?? 0,
            count: product.reviews?.length ?? product.stock ?? 0,
          },
        }))

        setProducts(productsFromApi)
        setLoadError('')
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Could not load products.', error)
          setLoadError('We couldn’t load the products. Check your connection and try again.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadProducts()
    return () => controller.abort()
  }, [])

  const categories = useMemo(
    () => ['All', ...new Set(products.map((product) => product.category))],
    [products],
  )

  const visibleProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const filteredProducts = products.filter((product) => {
      const matchesCategory =
        activeCategory === 'All' || product.category === activeCategory
      const matchesSearch =
        !normalizedSearch ||
        product.title.toLowerCase().includes(normalizedSearch) ||
        product.category.toLowerCase().includes(normalizedSearch)

      return matchesCategory && matchesSearch
    })

    if (sortOrder === 'price-low') {
      return filteredProducts.toSorted((a, b) => a.price - b.price)
    }
    if (sortOrder === 'price-high') {
      return filteredProducts.toSorted((a, b) => b.price - a.price)
    }
    if (sortOrder === 'rating') {
      return filteredProducts.toSorted(
        (a, b) => b.rating.rate - a.rating.rate,
      )
    }

    return filteredProducts
  }, [activeCategory, products, search, sortOrder])

  const cartItems = useMemo(
    () =>
      products
        .filter((product) => cart[product.id])
        .map((product) => ({ ...product, quantity: cart[product.id] })),
    [cart, products],
  )
  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0)
  const cartTotal = cartItems.reduce(
    (total, product) => total + product.price * product.quantity,
    0,
  )
  const heroProduct = products.find((product) =>
    product.category.toLowerCase().includes('electronics'),
  ) ?? products[0]

  function addToCart(product) {
    setCart((currentCart) => ({
      ...currentCart,
      [product.id]: (currentCart[product.id] ?? 0) + 1,
    }))
  }

  function removeFromCart(productId) {
    setCart((currentCart) => {
      const nextCart = { ...currentCart }
      if (nextCart[productId] > 1) {
        nextCart[productId] -= 1
      } else {
        delete nextCart[productId]
      }
      return nextCart
    })
  }

  return (
    <div className="storefront">
      <div className="announcement">
        <span>GOOD FINDS, BETTER DAYS</span>
        <span className="announcement-divider" aria-hidden="true">✦</span>
        <span>Free shipping on orders over $50</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#home" aria-label="Daylight home">
          <span className="brand-mark" aria-hidden="true">d</span>
          <span>daylight<span className="brand-period">.</span></span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#home">Home</a>
          <a className="nav-link" href="#shop">Shop</a>
          <a className="nav-link" href="#about">Our story</a>
        </nav>

        <div className="header-actions">
          <a className="contact-link" href="mailto:hello@daylight.shop">Contact</a>
          <button
            aria-expanded={cartOpen}
            aria-label={`Shopping bag, ${cartCount} items`}
            className="cart-button"
            onClick={() => setCartOpen((isOpen) => !isOpen)}
            type="button"
          >
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
              <path d="M5 8h14l1 12H4L5 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>
            <span>Bag</span>
            <span className="cart-count">{cartCount}</span>
          </button>
        </div>

        {cartOpen && (
          <aside className="cart-panel" aria-label="Shopping bag">
            <div className="cart-panel-heading">
              <h2>Your bag</h2>
              <button
                aria-label="Close shopping bag"
                className="close-cart"
                onClick={() => setCartOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>
            {cartItems.length === 0 ? (
              <p className="cart-empty">Your bag is waiting for something good.</p>
            ) : (
              <>
                <ul className="cart-list">
                  {cartItems.map((product) => (
                    <li className="cart-item" key={product.id}>
                      <img src={product.image} alt="" />
                      <div className="cart-item-info">
                        <span className="cart-item-title">{product.title}</span>
                        <span className="cart-item-price">
                          {product.quantity} × {formatPrice(product.price)}
                        </span>
                      </div>
                      <button
                        aria-label={`Remove one ${product.title} from bag`}
                        className="remove-item"
                        onClick={() => removeFromCart(product.id)}
                        type="button"
                      >
                        −
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="cart-total">
                  <span>Subtotal</span>
                  <strong>{formatPrice(cartTotal)}</strong>
                </div>
                <p className="cart-note">Shipping and taxes calculated at checkout.</p>
              </>
            )}
          </aside>
        )}
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="hero-kicker"><span /> LITTLE THINGS, WELL CHOSEN</p>
            <h1>Make room for<br />the <em>good stuff.</em></h1>
            <p className="hero-description">
              Thoughtful picks for your everyday — from the pieces you wear to
              the things you keep.
            </p>
            <a className="hero-cta" href="#shop">
              Explore the collection <span aria-hidden="true">↗</span>
            </a>
            <div className="hero-footnote">
              <span className="hero-asterisk" aria-hidden="true">✳</span>
              <span>Curated for the way you live.</span>
            </div>
          </div>
          <div className="hero-art" aria-label="Featured product">
            <div className="hero-art-circle" />
            <div className="hero-art-note">A LITTLE<br />EVERYDAY<br />MAGIC <span>✳</span></div>
            {heroProduct ? (
              <img
                className="hero-product-image"
                src={heroProduct.image}
                alt={heroProduct.title}
              />
            ) : (
              <div className="hero-image-placeholder" />
            )}
            <div className="hero-art-caption">PICKED WITH PURPOSE</div>
          </div>
          <span className="hero-side-label">THE DAYLIGHT EDIT — NO. 01</span>
        </section>

        <section className="shop-section" id="shop" aria-labelledby="shop-title">
          <div className="shop-heading">
            <div>
              <p className="section-kicker">THE GOOD STUFF</p>
              <h2 id="shop-title">Shop the edit<span>.</span></h2>
            </div>
            <p className="shop-subtitle">
              A few things we think you&apos;ll love.
              <span>{products.length ? `${products.length} finds to explore` : 'Fresh finds, coming right up'}</span>
            </p>
          </div>

          <div className="shop-toolbar">
            <div className="category-list" aria-label="Filter by category">
              {categories.map((category) => (
                <button
                  aria-pressed={activeCategory === category}
                  className={`category-button${activeCategory === category ? ' selected' : ''}`}
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  type="button"
                >
                  {category === 'All'
                    ? 'All finds'
                    : category.replace(/(^\w|\s\w)/g, (letter) => letter.toUpperCase())}
                </button>
              ))}
            </div>

            <div className="shop-tools">
              <label className="search-box">
                <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
                  <circle cx="8.8" cy="8.8" r="5.8" />
                  <path d="m13.2 13.2 4 4" />
                </svg>
                <input
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find something..."
                  type="search"
                  value={search}
                />
              </label>
              <label className="sort-box">
                <span className="visually-hidden">Sort products</span>
                <select
                  onChange={(event) => setSortOrder(event.target.value)}
                  value={sortOrder}
                >
                  <option value="featured">Featured</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="rating">Top rated</option>
                </select>
              </label>
            </div>
          </div>

          {loading && (
            <div className="product-grid" aria-label="Loading products" aria-busy="true">
              {Array.from({ length: 8 }, (_, index) => (
                <div className="product-skeleton" key={index}>
                  <div className="skeleton-image" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line short" />
                </div>
              ))}
            </div>
          )}

          {!loading && loadError && (
            <div className="load-state" role="alert">
              <span className="load-state-icon" aria-hidden="true">!</span>
              <h3>Our shelves are taking a moment.</h3>
              <p>{loadError}</p>
              <button
                className="retry-button"
                onClick={() => window.location.reload()}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !loadError && visibleProducts.length === 0 && (
            <div className="load-state">
              <span className="load-state-icon" aria-hidden="true">⌕</span>
              <h3>No finds just yet.</h3>
              <p>Try a different search or category.</p>
            </div>
          )}

          {!loading && !loadError && visibleProducts.length > 0 && (
            <div className="product-grid">
              {visibleProducts.map((product, index) => (
                <article className="product-card" key={product.id}>
                  <div className="product-image-wrap">
                    <span className="product-index">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <img
                      alt={product.title}
                      className="product-image"
                      loading="lazy"
                      src={product.image}
                    />
                    <button
                      aria-label={`Add ${product.title} to bag`}
                      className="quick-add"
                      onClick={() => addToCart(product)}
                      type="button"
                    >
                      <span>Add to bag</span>
                      <span aria-hidden="true">+</span>
                    </button>
                  </div>
                  <div className="product-info">
                    <div className="product-title-row">
                      <h3>{product.title}</h3>
                      <span className="product-price">{formatPrice(product.price)}</span>
                    </div>
                    <div className="product-meta">
                      <span>
                        {product.category.replace(/(^\w|\s\w)/g, (letter) =>
                          letter.toUpperCase(),
                        )}
                      </span>
                      <span className="product-rating">
                        <span aria-hidden="true">★</span> {product.rating.rate}
                        <span className="rating-count">({product.rating.count})</span>
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="about-strip" id="about">
          <span className="about-symbol" aria-hidden="true">✳</span>
          <p>Less scrolling, better finding. <em>That&apos;s the daylight way.</em></p>
          <a href="#shop">Find your favorite <span aria-hidden="true">↗</span></a>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home">
          <span className="brand-mark" aria-hidden="true">d</span>
          <span>daylight<span className="brand-period">.</span></span>
        </a>
        <span>Good things for every day.</span>
        <span>Product images and details via DummyJSON API.</span>
      </footer>
    </div>
  )
}

export default App
