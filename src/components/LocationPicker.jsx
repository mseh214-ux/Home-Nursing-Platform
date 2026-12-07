import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useLang } from '../i18n'

const CAIRO = { lat: 30.0444, lng: 31.2357 }

const pinIcon = L.divIcon({
  className: 'map-pin',
  html: '<span class="map-pin-dot"></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
})

export default function LocationPicker({ position, onPick, onAddress, address }) {
  const { t } = useLang()
  const holder = useRef(null)
  const map = useRef(null)
  const marker = useRef(null)
  const pickRef = useRef(onPick)
  const addrRef = useRef(onAddress)
  const geoReq = useRef(0)
  const fwdReq = useRef(0)
  const autoAddr = useRef('')
  const skipReverse = useRef(false)

  const [locating, setLocating] = useState(false)
  const [lookup, setLookup] = useState('')
  const [error, setError] = useState('')
  const [showMap, setShowMap] = useState(Boolean(position))

  pickRef.current = onPick
  addrRef.current = onAddress

  useEffect(() => {
    if (!showMap || !holder.current || map.current) return

    const start = position
      ? [position.lat, position.lng]
      : [CAIRO.lat, CAIRO.lng]

    const m = L.map(holder.current, {
      center: start,
      zoom: position ? 16 : 11,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(m)

    m.on('click', (e) => {
      pickRef.current({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      })
    })

    map.current = m

    return () => {
      m.remove()
      map.current = null
      marker.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMap])

  useEffect(() => {
    const m = map.current
    if (!m) return

    if (!position) {
      if (marker.current) {
        marker.current.remove()
        marker.current = null
      }
      return
    }

    const ll = [position.lat, position.lng]

    if (marker.current) {
      marker.current.setLatLng(ll)
    } else {
      marker.current = L.marker(ll, { icon: pinIcon, draggable: true }).addTo(m)
      marker.current.on('dragend', () => {
        const p = marker.current.getLatLng()
        pickRef.current({
          lat: Number(p.lat.toFixed(6)),
          lng: Number(p.lng.toFixed(6)),
        })
      })
    }

    m.setView(ll, Math.max(m.getZoom(), 15))

    /* العنوان جه من الخريطة نفسها، فمش محتاجين نكتبه فوق اللي المستخدم كتبه */
    if (skipReverse.current) {
      skipReverse.current = false
      return
    }

    const id = ++geoReq.current
    const url =
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=ar' +
      `&lat=${position.lat}&lon=${position.lng}`

    fetch(url, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (id !== geoReq.current) return
        const a = data && data.address
        if (!a) {
          setError(t('جبنالك الموقع على الخريطة، بس معرفناش نكتب اسم المنطقة. اكتب العنوان بإيدك.'))
          return
        }
        /* المحافظة الأول، وبعدها المدينة أو الحي، وبعدها المنطقة والشارع */
        const raw = [
          a.state || a.province || a.region,
          a.city || a.town || a.village || a.county,
          a.suburb || a.city_district || a.district || a.neighbourhood,
          a.road,
          a.house_number,
        ].filter(Boolean)
        const parts = raw.filter((part, i) => raw.indexOf(part) === i)
        const text = parts.length ? parts.join(' - ') : data.display_name
        if (text) {
          autoAddr.current = text
          addrRef.current && addrRef.current(text)
        } else {
          setError(t('جبنالك الموقع على الخريطة، بس معرفناش نكتب اسم المنطقة. اكتب العنوان بإيدك.'))
        }
      })
      .catch(() => {
        setError(t('جبنالك الموقع على الخريطة، بس معرفناش نكتب اسم المنطقة. اكتب العنوان بإيدك.'))
      })
  }, [position])

  /* لما يكتب العنوان بإيده: بندور على العنوان وبنحط الدبوس لوحده */
  useEffect(() => {
    const q = (address || '').trim()

    if (q.length < 6 || q === autoAddr.current) {
      setLookup('')
      return
    }

    const id = ++fwdReq.current

    const timer = setTimeout(() => {
      setLookup('searching')

      const url =
        'https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=ar' +
        `&countrycodes=eg&limit=1&q=${encodeURIComponent(q)}`

      fetch(url, { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rows) => {
          if (id !== fwdReq.current) return
          const hit = Array.isArray(rows) && rows[0]
          if (!hit) {
            setLookup('miss')
            return
          }
          setLookup('')
          skipReverse.current = true
          setShowMap(true)
          pickRef.current({
            lat: Number(Number(hit.lat).toFixed(6)),
            lng: Number(Number(hit.lon).toFixed(6)),
          })
        })
        .catch(() => {
          if (id === fwdReq.current) setLookup('miss')
        })
    }, 1100)

    return () => clearTimeout(timer)
  }, [address])

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError(t('جهازك أو المتصفح لا يدعم تحديد الموقع'))
      return
    }
    setLocating(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setShowMap(true)
        pickRef.current({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
      },
      (err) => {
        setLocating(false)
        setError(
          err.code === err.PERMISSION_DENIED
            ? t('محتاج توافق على إذن الموقع من المتصفح، أو حدد مكانك على الخريطة بإيدك')
            : t('معرفناش نجيب موقعك. حدد مكانك على الخريطة بالضغط عليها')
        )
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }, [])

  return (
    <div className="location-picker">
      <div className="location-actions">
        <button
          type="button"
          className="location-button"
          onClick={locate}
          disabled={locating}
        >
          {locating ? t('بنجيب موقعك...') : t('📍 استخدم موقعي الحالي')}
        </button>

        {!showMap && (
          <button
            type="button"
            className="location-link"
            onClick={() => setShowMap(true)}
          >{t('أو حدد مكانك على الخريطة')}</button>
        )}

        {position && (
          <span className="location-ok">{t('تم تحديد الموقع ✓')}</span>
        )}
      </div>

      {showMap && (
        <>
          <div className="location-map" ref={holder} />

          <p className="location-hint">{t('تقدر تسحب الدبوس أو تضغط على الخريطة لتظبيط المكان بالظبط.')}</p>
        </>
      )}

      {lookup === 'searching' && (
        <p className="location-hint">{t('بندور على العنوان على الخريطة...')}</p>
      )}

      {lookup === 'miss' && (
        <p className="location-hint">
          {t('معرفناش نلاقي العنوان ده على الخريطة، تقدر تحدد الدبوس بإيدك.')}
        </p>
      )}

      {error && <p className="location-error">{error}</p>}

      <input
        type="hidden"
        name="lat"
        value={position ? position.lat : ''}
      />
      <input
        type="hidden"
        name="lng"
        value={position ? position.lng : ''}
      />
    </div>
  )
}
