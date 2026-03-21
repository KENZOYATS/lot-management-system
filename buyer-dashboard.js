import { supabase } from './supabase.js'

function formatNumber(num) {
  return '₱' + parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

async function loadLots() {
  const { data: available, error: availError } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url)
    `)
    .neq('status', 'sold')
    .order('created_at', { ascending: false })

  if (availError) console.error('Error loading available lots:', availError)

  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const { data: sold, error: soldError } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url)
    `)
    .eq('status', 'sold')
    .gte('sold_at', thirtyDaysAgo.toISOString())
    .order('sold_at', { ascending: false })
    .limit(10)

  if (soldError) console.error('Error loading sold lots:', soldError)

  populateAvailableGrid(available || [])
  populateAvailableTable(available || [])
  populateSoldGrid(sold || [])
}

function populateAvailableGrid(lots) {
  const grid = document.getElementById('availableGrid')
  grid.innerHTML = ''

  if (lots.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-home"></i>
        <h3>No Available Lots</h3>
        <p>Check back later for new listings.</p>
      </div>`
    return
  }

  lots.forEach(lot => {
    const imageUrl = lot.property_images?.length ? lot.property_images[0].image_url : null
    const card = document.createElement('div')
    card.className = 'lot-card'
    card.setAttribute('data-id', lot.id)
    card.onclick = () => viewDetails(lot.id)
    card.innerHTML = `
      <div class="lot-image">
        ${imageUrl ? `<img src="${imageUrl}" alt="${lot.project_name}">` : `<i class="fas fa-home default-icon"></i>`}
      </div>
      <div class="lot-content">
        <h3>${lot.project_name}</h3>
        <p class="location"><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
      </div>`
    grid.appendChild(card)
  })
}

function populateAvailableTable(lots) {
  const tbody = document.getElementById('tableBody')
  tbody.innerHTML = ''
  lots.forEach(lot => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <td>${lot.project_name}</td>
      <td>${lot.location_name}</td>
      <td>${lot.lot_type || 'N/A'}</td>
      <td>₱${lot.price_per_sqm ? parseFloat(lot.price_per_sqm).toLocaleString() : 'N/A'}</td>
      <td>${lot.area_sqm || 'N/A'}</td>
      <td>₱${lot.tcp ? parseFloat(lot.tcp).toLocaleString() : 'N/A'}</td>
      <td>₱${lot.reservation_fee ? parseFloat(lot.reservation_fee).toLocaleString() : 'N/A'}</td>
      <td class="table-actions"><button onclick="viewDetails('${lot.id}')">View</button></td>`
    tbody.appendChild(row)
  })
}

function populateSoldGrid(lots) {
  const grid = document.getElementById('soldGrid')
  grid.innerHTML = ''
  if (lots.length === 0) {
    grid.innerHTML = `<div class="empty-state"><i class="fas fa-chart-line"></i><h3>No Sold Lots</h3><p>Sold lots in the last 30 days will appear here</p></div>`
    return
  }
  lots.forEach(lot => {
    const imageUrl = lot.property_images?.length ? lot.property_images[0].image_url : null
    const card = document.createElement('div')
    card.className = 'sold-card'
    card.onclick = () => viewDetails(lot.id)
    card.innerHTML = `
      <div class="sold-image">${imageUrl ? `<img src="${imageUrl}" alt="${lot.project_name}">` : `<i class="fas fa-home"></i>`}</div>
      <div class="sold-content">
        <span class="sold-badge"><i class="fas fa-tag"></i> SOLD</span>
        <h3>${lot.project_name}</h3>
        <p class="location"><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
      </div>`
    grid.appendChild(card)
  })
}

window.viewDetails = async function(lotId) {
  const { data: lot, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url),
      interested_buyers (buyer_name, contact_number, email)
    `)
    .eq('id', lotId)
    .single()
  if (error) {
    alert('Error loading lot details')
    return
  }

  document.getElementById('detailLotNumber').textContent = lot.lot_number || 'N/A'
  document.getElementById('detailProjectName').textContent = lot.project_name
  document.getElementById('detailLocation').textContent = lot.location_name
  document.getElementById('detailLotType').textContent = lot.lot_type || 'N/A'
  document.getElementById('detailPriceSqm').textContent = lot.price_per_sqm ? formatNumber(lot.price_per_sqm) : 'N/A'
  document.getElementById('detailArea').textContent = lot.area_sqm ? lot.area_sqm + ' sqm' : 'N/A'
  document.getElementById('detailTcp').textContent = lot.tcp ? formatNumber(lot.tcp) : 'N/A'
  document.getElementById('detailReservation').textContent = lot.reservation_fee ? formatNumber(lot.reservation_fee) : 'N/A'
  document.getElementById('detailDp30').textContent = lot.thirty_percent_dp ? formatNumber(lot.thirty_percent_dp) : 'N/A'
  document.getElementById('detailSpotDp').textContent = lot.spot_dp ? formatNumber(lot.spot_dp) : 'N/A'
  document.getElementById('detailBalance70').textContent = lot.seventy_percent_balance ? formatNumber(lot.seventy_percent_balance) : 'N/A'
  document.getElementById('detail3Years').textContent = lot.three_years_to_pay ? formatNumber(lot.three_years_to_pay) : 'N/A'
  document.getElementById('detail4Years').textContent = lot.four_years_to_pay ? formatNumber(lot.four_years_to_pay) : 'N/A'
  document.getElementById('detail5Years').textContent = lot.five_years_to_pay ? formatNumber(lot.five_years_to_pay) : 'N/A'

  const galleryGrid = document.getElementById('galleryGrid')
  galleryGrid.innerHTML = ''
  if (lot.property_images?.length) {
    lot.property_images.forEach(img => {
      const div = document.createElement('div')
      div.className = 'gallery-item'
      div.innerHTML = `<img src="${img.image_url}" alt="Lot">`
      galleryGrid.appendChild(div)
    })
  } else {
    galleryGrid.innerHTML = '<div class="gallery-item">No images</div>'
  }

  const buyersList = document.getElementById('interestedBuyersList')
  buyersList.innerHTML = ''
  if (lot.interested_buyers?.length) {
    lot.interested_buyers.forEach(buyer => {
      const li = document.createElement('li')
      li.textContent = buyer.buyer_name
      buyersList.appendChild(li)
    })
  } else {
    buyersList.innerHTML = '<li>No interested buyers yet</li>'
  }

  document.getElementById('lotDetailsModal').classList.add('active')
}

window.closeDetailsModal = function() {
  document.getElementById('lotDetailsModal').classList.remove('active')
}

window.setView = function(view) {
  const grid = document.getElementById('availableGrid')
  const table = document.getElementById('availableTable')
  const btns = document.querySelectorAll('.view-toggle button')
  btns.forEach(btn => btn.classList.remove('active'))
  if (view === 'grid') {
    grid.style.display = 'grid'
    table.classList.remove('active')
    btns[0].classList.add('active')
  } else {
    grid.style.display = 'none'
    table.classList.add('active')
    btns[1].classList.add('active')
  }
}

window.searchAvailable = function() {
  const term = document.getElementById('availableSearch').value.toLowerCase()
  document.querySelectorAll('#availableGrid .lot-card').forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(term) ? 'block' : 'none'
  })
  document.querySelectorAll('#availableLotsTable tbody tr').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none'
  })
}

window.searchSold = function() {
  const term = document.getElementById('soldSearch').value.toLowerCase()
  document.querySelectorAll('#soldGrid .sold-card').forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(term) ? 'block' : 'none'
  })
}

window.printTable = function() {
  const table = document.getElementById('availableLotsTable').cloneNode(true)
  const w = window.open('', '_blank')
  w.document.write(`
    <html><head><title>Available Lots</title>
    <style>body{font-family:Arial;padding:20px} table{width:100%;border-collapse:collapse} th,td{border:1px solid #ddd;padding:8px;text-align:left} th{background:#1a4d3e;color:white}</style>
    </head><body><h2 style="color:#1a4d3e;">Available Lots</h2>${table.outerHTML}</body></html>`)
  w.document.close()
  w.onload = () => w.print()
}

document.addEventListener('DOMContentLoaded', () => {
  loadLots()
  setView('grid')
})