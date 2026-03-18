import { supabase } from './supabase.js'

// Simple toast notification
function showToast(message) {
  const toast = document.createElement('div')
  toast.textContent = message
  toast.style.position = 'fixed'
  toast.style.bottom = '20px'
  toast.style.right = '20px'
  toast.style.backgroundColor = '#1a4d3e'
  toast.style.color = 'white'
  toast.style.padding = '12px 24px'
  toast.style.borderRadius = '8px'
  toast.style.zIndex = '9999'
  toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)'
  document.body.appendChild(toast)
  setTimeout(() => toast.remove(), 2000)
}

window.previewImages = function(input) {
  console.log('Selected files:', input.files);
}

const COMPANY_ID = 2     // BayLeaf
const COMPANY_NAME = 'DreamLand'

let currentLotId = null
let currentLotData = null

// Helper to format currency
function formatNumber(num) {
  return '₱' + parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Load all data for this company
async function loadLots() {
  // Available lots (not sold)
  const { data: available, error: availError } = await supabase
    .from('properties')
    .select('*')
    .eq('company_id', COMPANY_ID)
    .neq('status', 'sold')
    .order('created_at', { ascending: false })

  if (availError) console.error('Error loading available lots:', availError)

  // Sold lots (last 30 days)
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const { data: sold, error: soldError } = await supabase
    .from('properties')
    .select('*')
    .eq('company_id', COMPANY_ID)
    .eq('status', 'sold')
    .gte('sold_at', thirtyDaysAgo.toISOString())
    .order('sold_at', { ascending: false })
    .limit(10)

  if (soldError) console.error('Error loading sold lots:', soldError)

  // Populate grid and table
  populateAvailableGrid(available || [])
  populateAvailableTable(available || [])
  populateSoldGrid(sold || [])
}

// Populate the grid view (lots-grid)
function populateAvailableGrid(lots) {
  const grid = document.getElementById('availableGrid')
  grid.innerHTML = ''

  if (lots.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-home"></i>
        <h3>No Available Lots</h3>
        <p>Add new lots from the Home Dashboard</p>
      </div>
    `
    return
  }

  lots.forEach(lot => {
    const card = document.createElement('div')
    card.className = 'lot-card'
    card.setAttribute('data-id', lot.id)
    card.onclick = () => viewDetails(lot.id)
    card.innerHTML = `
      <div class="lot-image">
        ${lot.images && lot.images.length ? 
          `<img src="${lot.images[0]}" alt="${lot.project_name}">` : 
          `<i class="fas fa-home default-icon"></i>`
        }
      </div>
      <div class="lot-content">
        <h3>${lot.project_name}</h3>
        <p class="location"><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
      </div>
    `
    grid.appendChild(card)
  })
}

// Populate the table view (lots-table)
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
      <td class="table-actions">
        <button onclick="viewDetails('${lot.id}')">View</button>
      </td>
    `
    tbody.appendChild(row)
  })
}

// Populate the sold lots grid
function populateSoldGrid(lots) {
  const grid = document.getElementById('soldGrid')
  grid.innerHTML = ''

  if (lots.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-chart-line"></i>
        <h3>No Sold Lots</h3>
        <p>Sold lots in the last 30 days will appear here</p>
      </div>
    `
    return
  }

  lots.forEach(lot => {
    const card = document.createElement('div')
    card.className = 'sold-card'
    card.onclick = () => viewDetails(lot.id)
    card.innerHTML = `
      <div class="sold-image">
        ${lot.images && lot.images.length ? 
          `<img src="${lot.images[0]}" alt="${lot.project_name}">` : 
          `<i class="fas fa-home"></i>`
        }
      </div>
      <div class="sold-content">
        <span class="sold-badge"><i class="fas fa-tag"></i> SOLD</span>
        <h3>${lot.project_name}</h3>
        <p class="location"><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
      </div>
    `
    grid.appendChild(card)
  })
}

// View details function
window.viewDetails = async function(lotId) {
  currentLotId = lotId
  
  const { data: lot, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (image_url, is_primary),
      interested_buyers (buyer_name, contact_number, email)
    `)
    .eq('id', lotId)
    .single()

  if (error) {
    alert('Error loading lot details')
    return
  }

  currentLotData = lot
  renderDetailsView(lot)
  document.getElementById('lotDetailsModal').classList.add('active')
}

// Render the details modal in view mode
function renderDetailsView(lot) {
  const modalContent = document.querySelector('#lotDetailsModal .modal-content')
  
  modalContent.innerHTML = `
    <button class="close-modal" onclick="closeDetailsModal()">&times;</button>
    
    <div class="detail-section">
      <h2 class="detail-title">LOT NUMBER: <span id="detailLotNumber">${lot.lot_number || 'N/A'}</span></h2>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-images"></i> Gallery</h3>
      <div class="gallery-grid" id="galleryGrid">
        ${renderGallery(lot.property_images)}
        <div class="gallery-item add-photo-btn" onclick="addGalleryPhoto()">
          <i class="fas fa-plus"></i>
        </div>
      </div>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-info-circle"></i> Project Details</h3>
      <div class="info-grid">
        ${renderInfoItem('Project Name', lot.project_name)}
        ${renderInfoItem('Location', lot.location_name)}
        ${renderInfoItem('Lot Type', lot.lot_type || 'N/A')}
        ${renderInfoItem('Price / SQM', lot.price_per_sqm ? formatNumber(lot.price_per_sqm) : 'N/A')}
        ${renderInfoItem('Area', lot.area_sqm ? lot.area_sqm + ' sqm' : 'N/A')}
        ${renderInfoItem('TCP', lot.tcp ? formatNumber(lot.tcp) : 'N/A')}
        ${renderInfoItem('Reservation', lot.reservation_fee ? formatNumber(lot.reservation_fee) : 'N/A')}
        ${renderInfoItem('30% DP', lot.thirty_percent_dp ? formatNumber(lot.thirty_percent_dp) : 'N/A')}
        ${renderInfoItem('Spot DP', lot.spot_dp ? formatNumber(lot.spot_dp) : 'N/A')}
        ${renderInfoItem('70% Balance', lot.seventy_percent_balance ? formatNumber(lot.seventy_percent_balance) : 'N/A')}
      </div>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-calendar-alt"></i> Payment Terms</h3>
      <div class="payment-terms">
        ${renderTermCard('3 Years', lot.three_years_to_pay)}
        ${renderTermCard('4 Years', lot.four_years_to_pay)}
        ${renderTermCard('5 Years', lot.five_years_to_pay)}
      </div>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-users"></i> Interested Buyers</h3>
      <div class="buyers-list">
        <ol id="interestedBuyersList">
          ${renderBuyersList(lot.interested_buyers)}
        </ol>
      </div>
    </div>

    <div class="action-buttons">
      <button class="pin-btn" onclick="pinLot()">
        <i class="fas fa-thumbtack"></i> ${lot.is_pinned ? 'Unpin' : 'Pin'}
      </button>
      <button class="edit-btn" onclick="enableEditMode()">
        <i class="fas fa-edit"></i> Edit
      </button>
      <button class="post-btn" onclick="openPostModal()">
        <i class="fas fa-share-alt"></i> Post
      </button>
      <button class="delete-btn" onclick="deleteLot()">
        <i class="fas fa-trash"></i> Delete
      </button>
    </div>
  `
}

// Render edit mode
window.enableEditMode = function() {
  if (!currentLotData) return
  
  const modalContent = document.querySelector('#lotDetailsModal .modal-content')
  
  modalContent.innerHTML = `
    <button class="close-modal" onclick="closeDetailsModal()">&times;</button>
    
    <div class="detail-section">
      <h2 class="detail-title">EDIT LOT: ${currentLotData.project_name}</h2>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-images"></i> Gallery</h3>
      <div class="gallery-grid" id="galleryGrid">
        ${renderGallery(currentLotData.property_images)}
        <div class="gallery-item add-photo-btn" onclick="document.getElementById('editPhotoInput').click()">
          <i class="fas fa-plus"></i>
        </div>
      </div>
      <input type="file" id="editPhotoInput" accept="image/*" style="display: none;" multiple onchange="handleEditImageUpload(this)">
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-info-circle"></i> Project Details</h3>
      <div class="info-grid" id="editForm">
        ${renderEditField('project_name', 'Project Name', currentLotData.project_name, 'text')}
        ${renderEditField('lot_number', 'Lot Number', currentLotData.lot_number, 'number')}
        ${renderEditField('location_name', 'Location', currentLotData.location_name, 'text')}
        ${renderEditField('location_link', 'Location Link', currentLotData.location_link, 'url')}
        ${renderEditSelect('lot_type', 'Lot Type', currentLotData.lot_type, ['Corner', 'Middle', 'End'])}
        ${renderEditField('price_per_sqm', 'Price / SQM', currentLotData.price_per_sqm, 'number')}
        ${renderEditField('area_sqm', 'Area (sqm)', currentLotData.area_sqm, 'number')}
        ${renderEditField('tcp', 'TCP', currentLotData.tcp, 'number')}
        ${renderEditField('reservation_fee', 'Reservation', currentLotData.reservation_fee, 'number')}
        ${renderEditField('thirty_percent_dp', '30% DP', currentLotData.thirty_percent_dp, 'number')}
        ${renderEditField('spot_dp', 'Spot DP', currentLotData.spot_dp, 'number')}
        ${renderEditField('seventy_percent_balance', '70% Balance', currentLotData.seventy_percent_balance, 'number')}
        ${renderEditField('three_years_to_pay', '3 Years Monthly', currentLotData.three_years_to_pay, 'number')}
        ${renderEditField('four_years_to_pay', '4 Years Monthly', currentLotData.four_years_to_pay, 'number')}
        ${renderEditField('five_years_to_pay', '5 Years Monthly', currentLotData.five_years_to_pay, 'number')}
        ${renderEditSelect('company', 'Company', 
          currentLotData.company_id === 1 ? 'BayLeaf' : currentLotData.company_id === 2 ? 'DreamLand' : 'Donson', 
          ['BayLeaf', 'DreamLand', 'Donson']
        )}
      </div>
    </div>

    <div class="detail-section">
      <h3 class="detail-title"><i class="fas fa-users"></i> Interested Buyers</h3>
      <textarea id="editBuyers" rows="4" class="edit-textarea" placeholder="Enter buyer names (one per line)">${currentLotData.interested_buyers?.map(b => b.buyer_name).join('\n') || ''}</textarea>
    </div>

    <div class="action-buttons">
      <button class="edit-btn" onclick="saveEdit()">
        <i class="fas fa-save"></i> Save Changes
      </button>
      <button class="cancel-btn" onclick="cancelEdit()">
        <i class="fas fa-times"></i> Cancel
      </button>
    </div>
  `
}

window.cancelEdit = function() {
  if (currentLotId) {
    viewDetails(currentLotId)
  } else {
    closeDetailsModal()
  }
}

// Save edited data
window.saveEdit = async function() {
  if (!currentLotId || !currentLotData) return

  const formData = {
    project_name: document.getElementById('edit_project_name')?.value || currentLotData.project_name,
    lot_number: parseInt(document.getElementById('edit_lot_number')?.value) || null,
    location_name: document.getElementById('edit_location_name')?.value || currentLotData.location_name,
    location_link: document.getElementById('edit_location_link')?.value || null,
    lot_type: document.getElementById('edit_lot_type')?.value || currentLotData.lot_type,
    price_per_sqm: parseFloat(document.getElementById('edit_price_per_sqm')?.value) || 0,
    area_sqm: parseFloat(document.getElementById('edit_area_sqm')?.value) || 0,
    tcp: parseFloat(document.getElementById('edit_tcp')?.value) || 0,
    reservation_fee: parseFloat(document.getElementById('edit_reservation_fee')?.value) || null,
    thirty_percent_dp: parseFloat(document.getElementById('edit_thirty_percent_dp')?.value) || null,
    spot_dp: parseFloat(document.getElementById('edit_spot_dp')?.value) || null,
    seventy_percent_balance: parseFloat(document.getElementById('edit_seventy_percent_balance')?.value) || null,
    three_years_to_pay: parseFloat(document.getElementById('edit_three_years_to_pay')?.value) || null,
    four_years_to_pay: parseFloat(document.getElementById('edit_four_years_to_pay')?.value) || null,
    five_years_to_pay: parseFloat(document.getElementById('edit_five_years_to_pay')?.value) || null,
    company_id: getCompanyId(document.getElementById('edit_company')?.value || 'BayLeaf')
  }

  const { error } = await supabase
    .from('properties')
    .update(formData)
    .eq('id', currentLotId)

  if (error) {
    alert('Error updating lot: ' + error.message)
    return
  }

  // Update interested buyers
  const buyersText = document.getElementById('editBuyers')?.value
  if (buyersText !== undefined) {
    await supabase
      .from('interested_buyers')
      .delete()
      .eq('property_id', currentLotId)

    if (buyersText.trim()) {
      const buyers = buyersText.split('\n').map(b => b.trim()).filter(b => b)
      const buyerInserts = buyers.map(name => ({
        property_id: currentLotId,
        buyer_name: name,
        status: 'interested'
      }))
      await supabase.from('interested_buyers').insert(buyerInserts)
    }
  }

  showToast('Lot updated successfully!')
  viewDetails(currentLotId)
  loadLots()
}

// Helper functions for rendering
function renderGallery(images) {
  if (!images || !images.length) return ''
  return images.map(img => `
    <div class="gallery-item">
      <img src="${img.image_url}" alt="Lot">
    </div>
  `).join('')
}

function renderInfoItem(label, value) {
  return `
    <div class="info-item">
      <span class="info-label">${label}</span>
      <span class="info-value">${value}</span>
    </div>
  `
}

function renderTermCard(years, amount) {
  return `
    <div class="term-card">
      <div class="term-years">${years}</div>
      <div class="term-amount">${amount ? formatNumber(amount) : 'N/A'}</div>
      <div style="font-size: 0.8rem;">monthly</div>
    </div>
  `
}

function renderBuyersList(buyers) {
  if (!buyers || !buyers.length) return '<li>No interested buyers yet</li>'
  return buyers.map(buyer => `<li>${buyer.buyer_name}</li>`).join('')
}

function renderEditField(id, label, value, type = 'text') {
  const displayValue = value || ''
  return `
    <div class="info-item">
      <span class="info-label">${label}</span>
      <input type="${type}" id="edit_${id}" value="${displayValue}" class="edit-input" step="${type === 'number' ? '0.01' : ''}">
    </div>
  `
}

function renderEditSelect(id, label, value, options) {
  return `
    <div class="info-item">
      <span class="info-label">${label}</span>
      <select id="edit_${id}" class="edit-select">
        ${options.map(opt => `<option value="${opt}" ${value === opt ? 'selected' : ''}>${opt}</option>`).join('')}
      </select>
    </div>
  `
}

// Handle image upload during edit
window.handleEditImageUpload = async function(input) {
  if (!input.files.length || !currentLotId) return

  for (let i = 0; i < input.files.length; i++) {
    const file = input.files[i]
    const filePath = `${currentLotId}/${Date.now()}_${file.name}`
    
    const { error: uploadError } = await supabase.storage
      .from('property-images')
      .upload(filePath, file)

    if (uploadError) {
      console.error('Upload error:', uploadError)
      continue
    }

    const { data: { publicUrl } } = supabase.storage
      .from('property-images')
      .getPublicUrl(filePath)

    await supabase.from('property_images').insert({
      property_id: currentLotId,
      image_url: publicUrl,
      is_primary: false
    })
  }

  showToast('Images uploaded successfully!')
  viewDetails(currentLotId)
}

window.pinLot = async function() {
  if (!currentLotId || !currentLotData) return

  const newPinnedState = !currentLotData.is_pinned
  const updates = { is_pinned: newPinnedState }
  if (newPinnedState) updates.pinned_at = new Date()

  const { error } = await supabase
    .from('properties')
    .update(updates)
    .eq('id', currentLotId)

  if (!error) {
    showToast(newPinnedState ? 'Lot pinned!' : 'Lot unpinned!')
    currentLotData.is_pinned = newPinnedState
    viewDetails(currentLotId)
    // No pinned section in company dashboards
  }
}

window.deleteLot = async function() {
  if (!currentLotId) return
  if (confirm('Are you sure you want to delete this lot?')) {
    const { error } = await supabase
      .from('properties')
      .delete()
      .eq('id', currentLotId)
    if (!error) {
      showToast('Lot deleted')
      closeDetailsModal()
      loadLots()
    }
  }
}

window.closeDetailsModal = function() {
  document.getElementById('lotDetailsModal').classList.remove('active')
  currentLotId = null
  currentLotData = null
}

window.closeAddModal = function() {
  document.getElementById('addLotModal').classList.remove('active')
  document.getElementById('addLotForm').reset()
}

// ---------- POST FEATURE ----------

// Open post modal
window.openPostModal = function() {
  if (!currentLotData) return

  const modal = document.getElementById('postModal')
  const selector = document.getElementById('postImageSelector')

  // Load images from current lot
  const images = currentLotData.property_images || []
  selector.innerHTML = ''
  if (images.length === 0) {
    selector.innerHTML = '<p style="grid-column:1/-1; text-align:center;">No images available</p>'
  } else {
    images.forEach((img, index) => {
      const div = document.createElement('div')
      div.className = 'post-image-item'
      div.innerHTML = `
        <img src="${img.image_url}" alt="Lot image">
        <label>
          <input type="checkbox" class="post-image-checkbox" value="${img.image_url}" checked>
          Select
        </label>
      `
      selector.appendChild(div)
    })
  }

  // Load draft if exists
  const draftKey = `postDraft_${currentLotData.id}`
  const draft = JSON.parse(localStorage.getItem(draftKey) || '{}')
  
  document.getElementById('postCaption').value = draft.caption || ''
  document.getElementById('includeDetails').checked = draft.includeDetails !== undefined ? draft.includeDetails : true

  // Restore selected images
  if (draft.selectedImages && draft.selectedImages.length > 0) {
    const checkboxes = document.querySelectorAll('.post-image-checkbox')
    checkboxes.forEach(cb => {
      cb.checked = draft.selectedImages.includes(cb.value)
    })
  }

  // Attach change listeners to save draft
  const saveDraft = () => {
    const selected = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value)
    const draftData = {
      caption: document.getElementById('postCaption').value,
      includeDetails: document.getElementById('includeDetails').checked,
      selectedImages: selected
    }
    localStorage.setItem(draftKey, JSON.stringify(draftData))
    updatePostPreview()
  }

  document.getElementById('postCaption').addEventListener('input', saveDraft)
  document.getElementById('includeDetails').addEventListener('change', saveDraft)
  selector.addEventListener('change', saveDraft)

  updatePostPreview()
  modal.classList.add('active')
}

// Close post modal
window.closePostModal = function() {
  document.getElementById('postModal').classList.remove('active')
}

// Update live preview
function updatePostPreview() {
  const caption = document.getElementById('postCaption').value.trim()
  const includeDetails = document.getElementById('includeDetails').checked
  const selectedImages = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value)

  let preview = ''
  if (caption) preview += caption + '\n\n'
  if (includeDetails && currentLotData) {
    preview += `📍 Location: ${currentLotData.location_name || 'N/A'}\n`
    preview += `💰 TCP: ${formatNumber(currentLotData.tcp || 0)}\n`
    preview += `📐 Area: ${currentLotData.area_sqm || 'N/A'} sqm\n`
    preview += `🏷️ Price/SQM: ${formatNumber(currentLotData.price_per_sqm || 0)}\n`
    if (currentLotData.location_link) {
      preview += `🔗 Map: ${currentLotData.location_link}`
    }
  }
  if (selectedImages.length > 0) {
    preview += `\n\n📷 ${selectedImages.length} image(s) selected`
  }
  document.getElementById('postPreview').innerText = preview || 'Your post will appear here...'
}

// Share on Facebook
window.shareOnFacebook = function() {
  const caption = document.getElementById('postCaption').value.trim()
  const includeDetails = document.getElementById('includeDetails').checked
  const selectedImages = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value)

  if (selectedImages.length === 0) {
    alert('Please select at least one image.')
    return
  }

  const lot = currentLotData
  const lotName = lot.project_name
  const detailsText = includeDetails ? 
    `📍 ${lot.location_name || 'N/A'} | 💰 ${formatNumber(lot.tcp || 0)} | 📐 ${lot.area_sqm || 'N/A'} sqm` : 
    ''

  // Generate a unique key
  const key = Date.now() + '_' + Math.random().toString(36).substring(2, 8)
  const storageData = {
    lotName,
    images: selectedImages,
    details: includeDetails ? {
      'Location': lot.location_name || 'N/A',
      'TCP': formatNumber(lot.tcp || 0),
      'Area': (lot.area_sqm || 'N/A') + ' sqm',
      'Price/SQM': formatNumber(lot.price_per_sqm || 0)
    } : null,
    detailsText,
    caption
  }
  localStorage.setItem(`post_${key}`, JSON.stringify(storageData))

  // Preview URL
  const previewUrl = window.location.origin + '/lot-preview.html?key=' + key

  // Facebook share dialog
  const quote = encodeURIComponent(caption + (includeDetails ? '\n\n' + detailsText : ''))
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(previewUrl)}&quote=${quote}`
  window.open(fbUrl, '_blank', 'width=600,height=400')

  closePostModal()
  showToast('Facebook share dialog opened!')
}

// Copy to clipboard
window.copyPostToClipboard = function() {
  const previewText = document.getElementById('postPreview').innerText
  if (!previewText || previewText === 'Your post will appear here...') {
    alert('Nothing to copy. Please add a caption or select details.')
    return
  }

  navigator.clipboard.writeText(previewText).then(() => {
    showToast('Post text copied to clipboard!')
    closePostModal()
  }).catch(err => {
    alert('Failed to copy: ' + err)
  })
}

// Toggle select all / deselect all images
window.selectAllImages = function() {
  const checkboxes = document.querySelectorAll('#postImageSelector .post-image-checkbox')
  const allChecked = Array.from(checkboxes).every(cb => cb.checked)
  
  checkboxes.forEach(cb => cb.checked = !allChecked)
  
  if (currentLotData) {
    const draftKey = `postDraft_${currentLotData.id}`
    const selected = Array.from(document.querySelectorAll('#postImageSelector .post-image-checkbox:checked')).map(cb => cb.value)
    const draftData = {
      caption: document.getElementById('postCaption').value,
      includeDetails: document.getElementById('includeDetails').checked,
      selectedImages: selected
    }
    localStorage.setItem(draftKey, JSON.stringify(draftData))
    updatePostPreview()
  }
}

// Helper to convert company name to ID
function getCompanyId(name) {
  const map = { 'BayLeaf': 1, 'DreamLand': 2, 'Donson': 3 }
  return map[name] || 1
}

// Add form submission (for adding new lots)
document.getElementById('addLotForm').addEventListener('submit', async function(e) {
  e.preventDefault()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    alert('You must be logged in')
    return
  }

  const formData = {
    project_name: document.getElementById('projectName').value,
    lot_number: (() => {
      const val = document.getElementById('lotNumber').value.trim()
      return val === '' ? null : (isNaN(parseInt(val)) ? null : parseInt(val))
    })(),
    location_name: document.getElementById('locationName').value,
    location_link: document.getElementById('locationLink').value || null,
    lot_type: document.getElementById('lotType').value,
    price_per_sqm: parseFloat(document.getElementById('priceSqm').value) || 0,
    area_sqm: parseFloat(document.getElementById('area').value) || 0,
    tcp: parseFloat(document.getElementById('tcp').value) || 0,
    reservation_fee: parseFloat(document.getElementById('reservation').value) || null,
    thirty_percent_dp: parseFloat(document.getElementById('dp30').value) || null,
    spot_dp: parseFloat(document.getElementById('spotDp').value) || null,
    seventy_percent_balance: parseFloat(document.getElementById('balance70').value) || null,
    three_years_to_pay: parseFloat(document.getElementById('threeYears').value) || null,
    four_years_to_pay: parseFloat(document.getElementById('fourYears').value) || null,
    five_years_to_pay: parseFloat(document.getElementById('fiveYears').value) || null,
    company_id: getCompanyId(document.getElementById('company').value),
    agent_id: user.id,
    status: 'available',
    is_pinned: false
  }

  const { data: property, error: propError } = await supabase
    .from('properties')
    .insert([formData])
    .select()
    .single()

  if (propError) {
    alert('Error saving lot: ' + propError.message)
    return
  }

  // Handle interested buyers
  const buyersText = document.getElementById('interestedBuyers').value
  if (buyersText.trim()) {
    const buyers = buyersText.split('\n').map(b => b.trim()).filter(b => b)
    const buyerInserts = buyers.map(name => ({
      property_id: property.id,
      buyer_name: name,
      status: 'interested'
    }))
    await supabase.from('interested_buyers').insert(buyerInserts)
  }

  // Handle image uploads
  const fileInput = document.getElementById('photoInput')
  if (fileInput.files.length > 0) {
    for (let i = 0; i < fileInput.files.length; i++) {
      const file = fileInput.files[i]
      const filePath = `${property.id}/${Date.now()}_${file.name}`
      
      const { error: uploadError } = await supabase.storage
        .from('property-images')
        .upload(filePath, file)

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('property-images')
          .getPublicUrl(filePath)
        
        await supabase.from('property_images').insert({
          property_id: property.id,
          image_url: publicUrl,
          is_primary: i === 0
        })
      }
    }
  }

  showToast('Lot added successfully!')
  closeAddModal()
  loadLots()
})

// View toggle
window.setView = function(view) {
  const grid = document.getElementById('availableGrid')
  const table = document.getElementById('availableTable')
  const buttons = document.querySelectorAll('.view-toggle button')
  
  buttons.forEach(btn => btn.classList.remove('active'))
  
  if (view === 'grid') {
    grid.style.display = 'grid'
    table.classList.remove('active')
    buttons[0].classList.add('active')
  } else {
    grid.style.display = 'none'
    table.classList.add('active')
    buttons[1].classList.add('active')
  }
}

// Search functions
window.searchAvailable = function() {
  const searchTerm = document.getElementById('availableSearch').value.toLowerCase()
  const cards = document.querySelectorAll('#availableGrid .lot-card')
  const rows = document.querySelectorAll('#availableLotsTable tbody tr')

  cards.forEach(card => {
    const text = card.textContent.toLowerCase()
    card.style.display = text.includes(searchTerm) ? 'block' : 'none'
  })

  rows.forEach(row => {
    const text = row.textContent.toLowerCase()
    row.style.display = text.includes(searchTerm) ? '' : 'none'
  })
}

window.searchSold = function() {
  const searchTerm = document.getElementById('soldSearch').value.toLowerCase()
  const cards = document.querySelectorAll('#soldGrid .sold-card')
  
  cards.forEach(card => {
    const text = card.textContent.toLowerCase()
    card.style.display = text.includes(searchTerm) ? 'block' : 'none'
  })
}

// Print table
window.printTable = function() {
  const table = document.getElementById('availableLotsTable').cloneNode(true)
  const printWindow = window.open('', '_blank')
  
  printWindow.document.write(`
    <html>
      <head>
        <title>${COMPANY_NAME} Available Lots</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background: #1a4d3e; color: white; }
        </style>
      </head>
      <body>
        <h2 style="color: #1a4d3e;">${COMPANY_NAME} Available Lots</h2>
        ${table.outerHTML}
      </body>
    </html>
  `)
  
  printWindow.document.close()
  printWindow.print()
}

// Add CSS for edit inputs (already in HTML, but ensure it's here)
const style = document.createElement('style')
style.textContent = `
  .edit-input, .edit-select, .edit-textarea {
    width: 100%;
    padding: 8px 12px;
    border: 2px solid var(--primary-light);
    border-radius: 8px;
    font-size: 1rem;
    margin-top: 4px;
    background: white;
  }
  .edit-input:focus, .edit-select:focus, .edit-textarea:focus {
    outline: none;
    border-color: var(--primary);
  }
  .edit-textarea {
    min-height: 100px;
    resize: vertical;
  }
  .cancel-btn {
    flex: 1;
    padding: 14px;
    border: none;
    border-radius: 10px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
    background: #e2e8f0;
    color: var(--text-dark);
  }
  .cancel-btn:hover {
    background: #cbd5e1;
  }
`
document.head.appendChild(style)

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
  loadLots()
  setView('grid')
})