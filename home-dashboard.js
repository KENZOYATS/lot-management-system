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
  const container = document.getElementById('imagePreviewContainer');
  container.innerHTML = '';
  if (input.files) {
    Array.from(input.files).forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = document.createElement('img');
        img.src = e.target.result;
        img.style.width = '80px';
        img.style.height = '80px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '8px';
        img.style.border = '1px solid #e2e8f0';
        container.appendChild(img);
      };
      reader.readAsDataURL(file);
    });
  }
}

let currentLotId = null
let currentLotData = null

// Helper to format currency
function formatNumber(num) {
  return '₱' + parseFloat(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Load all dashboard data
async function loadDashboard() {
  await loadPinnedLots()
  await loadRecentlyAdded()
  await loadRecentlySold()
}

// Fetch pinned lots
async function loadPinnedLots() {
 const { data: pinned, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url, is_primary)
    `)
    .eq('is_pinned', true)
    .neq('status', 'sold')
    .order('pinned_at', { ascending: false })

  if (error) {
    console.error('Error loading pinned lots:', error)
    return
  }


  const container = document.getElementById('pinnedGrid')
  container.innerHTML = ''

  if (!pinned || pinned.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-thumbtack"></i>
        <h3>No Pinned Lots</h3>
        <p>Click the pin button on any lot to pin it here</p>
      </div>
    `
    return
  }

  pinned.forEach(lot => {
    const card = createLotCard(lot)
    container.appendChild(card)
  })
}
window.loadPinnedLots = loadPinnedLots

async function loadRecentlyAdded() {
  const { data: added, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url, is_primary)
    `)
    .neq('status', 'sold')
    .order('created_at', { ascending: false })
    .limit(5)

  if (error) {
    console.error('Error loading recently added:', error)
    return
  }

  const container = document.getElementById('recentlyAdded')
  container.innerHTML = ''

  if (!added || added.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 30px 20px;">
        <i class="fas fa-clock"></i>
        <h3>No Recently Added Lots</h3>
        <p>Click "ADD NEW LOT" to add your first lot</p>
        <button class="empty-state-btn" onclick="openAddModal()">Add New Lot</button>
      </div>
    `
    return
  }

  added.forEach(lot => {
    const item = createRecentItem(lot)
    container.appendChild(item)
  })
}

async function loadRecentlySold() {
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const { data: sold, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url, is_primary)
    `)
    .eq('status', 'sold')
    .gte('sold_at', thirtyDaysAgo.toISOString())
    .order('sold_at', { ascending: false })
    .limit(5)

  if (error) {
    console.error('Error loading recently sold:', error)
    return
  }

  const container = document.getElementById('recentlySold')
  container.innerHTML = ''

  if (!sold || sold.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 30px 20px;">
        <i class="fas fa-chart-line"></i>
        <h3>No Sold Lots</h3>
        <p>Sold lots in the last 30 days will appear here</p>
      </div>
    `
    return
  }

  sold.forEach(lot => {
    const item = createRecentItem(lot, true)
    container.appendChild(item)
  })
}

function createLotCard(lot) {
 const primaryImage = lot.property_images?.length ? lot.property_images[0].image_url : null;
  const div = document.createElement('div')
  div.className = 'lot-card'
  div.setAttribute('data-id', lot.id)
  div.innerHTML = `
    <div class="lot-image">
      ${primaryImage ? 
        `<img src="${primaryImage}" alt="${lot.project_name}">` : 
        `<i class="fas fa-home default-icon"></i>`
      }
    </div>
    <div class="lot-content">
      <h3>${lot.project_name}</h3>
      <p class="location"><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
      <button class="view-btn" onclick="viewDetails('${lot.id}')">VIEW DETAILS</button>
    </div>
  `
  return div
}
function createRecentItem(lot, isSold = false) {
 const primaryImage = lot.property_images?.length ? lot.property_images[0].image_url : null;
  const div = document.createElement('div')
  div.className = 'recent-item'
  div.setAttribute('data-id', lot.id)
  div.innerHTML = `
    <div class="recent-item-image">
      ${primaryImage ? 
        `<img src="${primaryImage}" alt="${lot.project_name}">` : 
        `<i class="fas fa-home"></i>`
      }
    </div>
    <div class="recent-item-info">
      <h4>${lot.project_name}</h4>
      <p><i class="fas fa-map-marker-alt"></i> ${lot.location_name}</p>
    </div>
    ${isSold ? '<span class="sold-badge">Sold</span>' : 
      `<button class="view-small" onclick="viewDetails('${lot.id}')">VIEW</button>`}
  `
  return div
}

// View details function
window.viewDetails = async function(lotId) {
  currentLotId = lotId
  
  const { data: lot, error } = await supabase
    .from('properties')
    .select(`
      *,
      property_images (id, image_url, is_primary),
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
      <button class="sold-btn" id="markSoldBtn" onclick="toggleSoldStatus()">
    <i class="fas fa-tag"></i> ${lot.status === 'sold' ? 'Mark as Available' : 'Mark as Sold'}
</button>
      <button class="delete-btn" onclick="deleteLot()">
        <i class="fas fa-trash"></i> Delete
      </button>
    </div>
  `
}

// Render edit mode (unchanged from previous)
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
  ${currentLotData.property_images?.map((img, idx) => `
    <div class="gallery-item" style="position: relative;">
      <img src="${img.image_url}" alt="Lot image">
      <button class="delete-image-btn" onclick="deleteGalleryImage(${idx}); event.stopPropagation();" style="position: absolute; top: 5px; right: 5px; background: red; color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer;">✕</button>
    </div>
  `).join('') || ''}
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
      ${renderEditField('lot_number', 'Lot Number', currentLotData.lot_number, 'text')}
        ${renderEditField('location_name', 'Location', currentLotData.location_name, 'text')}
        ${renderEditField('location_link', 'Location Link', currentLotData.location_link, 'url')}
      <div class="info-item">
    <span class="info-label">Lot Type</span>
    <input type="text" id="edit_lot_type" list="editLotTypeList" value="${currentLotData.lot_type || ''}" class="edit-input">
    <datalist id="editLotTypeList">
        <option>Corner</option>
        <option>Middle</option>
        <option>Inner</option>
    </datalist>
</div>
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

// Save edited data (unchanged)
window.saveEdit = async function() {
  if (!currentLotId || !currentLotData) return

  const formData = {
    project_name: document.getElementById('edit_project_name')?.value || currentLotData.project_name,
   lot_number: document.getElementById('edit_lot_number')?.value.trim() || null,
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
  loadDashboard()
}

// Cancel edit (new function)
window.cancelEdit = function() {
  if (currentLotId) {
    viewDetails(currentLotId);
  } else {
    closeDetailsModal();
  }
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

// Pin/Unpin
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
    if (typeof window.loadPinnedLots === 'function') window.loadPinnedLots()
  }
}

// Delete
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
      loadDashboard()
    }
  }
}
window.toggleSoldStatus = async function() {
    if (!currentLotId || !currentLotData) return;

    const newStatus = currentLotData.status === 'sold' ? 'available' : 'sold';
    const updates = { status: newStatus };
    if (newStatus === 'sold') {
        updates.sold_at = new Date().toISOString();
    } else {
        updates.sold_at = null;
    }

    const { error } = await supabase
        .from('properties')
        .update(updates)
        .eq('id', currentLotId);

    if (error) {
        alert('Error updating status: ' + error.message);
    } else {
        showToast(`Lot marked as ${newStatus === 'sold' ? 'sold' : 'available'}!`);
        closeDetailsModal();
        loadDashboard(); // refresh the dashboard
    }
}

// Close modals
window.closeDetailsModal = function() {
  document.getElementById('lotDetailsModal').classList.remove('active')
  currentLotId = null
  currentLotData = null
}

window.closeAddModal = function() {
  document.getElementById('addLotModal').classList.remove('active')
  document.getElementById('addLotForm').reset()
}
window.openAddModal = function() {
  document.getElementById('addLotModal').classList.add('active')
}

// Add gallery photo placeholder
window.addGalleryPhoto = function() {
  alert('To add photos, please use the edit mode.');
}

// ---------- POST FEATURE ----------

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
  
  // Restore caption
  document.getElementById('postCaption').value = draft.caption || ''
  
  // Restore detail checkboxes
  if (draft.selectedDetails && draft.selectedDetails.length > 0) {
    document.querySelectorAll('.detail-check').forEach(cb => {
      cb.checked = draft.selectedDetails.includes(cb.dataset.field)
    })
  } else {
    // default: all checked
    document.querySelectorAll('.detail-check').forEach(cb => cb.checked = true)
  }
  
  // Restore custom details text
  document.getElementById('postCustomDetails').value = draft.customDetails || ''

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
    const selectedDetails = Array.from(document.querySelectorAll('.detail-check:checked')).map(cb => cb.dataset.field)
    const draftData = {
      caption: document.getElementById('postCaption').value,
      selectedDetails: selectedDetails,
      customDetails: document.getElementById('postCustomDetails').value,
      selectedImages: selected
    }
    localStorage.setItem(draftKey, JSON.stringify(draftData))
    updatePostPreview()
  }

  document.getElementById('postCaption').addEventListener('input', saveDraft)
  document.getElementById('postCustomDetails').addEventListener('input', saveDraft)
  document.querySelectorAll('.detail-check').forEach(cb => cb.addEventListener('change', saveDraft))
  selector.addEventListener('change', saveDraft)

  updatePostPreview()
  modal.classList.add('active')
}

// Close post modal
window.closePostModal = function() {
  document.getElementById('postModal').classList.remove('active')
}

function updatePostPreview() {
  const caption = document.getElementById('postCaption').value.trim();
  const selectedFields = Array.from(document.querySelectorAll('.detail-check:checked')).map(cb => cb.dataset.field);
  const customDetails = document.getElementById('postCustomDetails').value.trim();
  const selectedImages = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value);

  let details = '';
  if (selectedFields.length > 0 && currentLotData) {
    const parts = [];
    if (selectedFields.includes('location_name')) parts.push(`📍 Location: ${currentLotData.location_name || 'N/A'}`);
    if (selectedFields.includes('tcp')) parts.push(`💰 TCP: ${formatNumber(currentLotData.tcp || 0)}`);
    if (selectedFields.includes('area_sqm')) parts.push(`📐 Area: ${currentLotData.area_sqm || 'N/A'} sqm`);
    if (selectedFields.includes('price_per_sqm')) parts.push(`🏷️ Price/SQM: ${formatNumber(currentLotData.price_per_sqm || 0)}`);
    details = parts.join('\n');
  }
  if (customDetails) {
    details += (details ? '\n\n' : '') + customDetails;
  }

  let preview = '';
  if (caption) preview += caption + '\n\n';
  if (details) preview += details + '\n\n';
  if (selectedImages.length > 0) preview += `📷 ${selectedImages.length} image(s) selected`;
  document.getElementById('postPreview').innerText = preview || 'Your post will appear here...';
}
window.shareOnFacebook = async function() {
  const previewText = document.getElementById('postPreview').innerText
  if (!previewText || previewText === 'Your post will appear here...') {
    alert('Nothing to share. Please add a caption or select details.')
    return
  }

  const selectedImages = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value)
  if (selectedImages.length === 0) {
    alert('Please select at least one image.')
    return
  }

  const lot = currentLotData
  const lotName = lot.project_name
  const detailsText = previewText.split('\n\n').pop() // use the details part from preview
  const caption = document.getElementById('postCaption').value.trim()
  const selectedDetails = Array.from(document.querySelectorAll('.detail-check:checked')).map(cb => cb.dataset.field)
  const customDetails = document.getElementById('postCustomDetails').value.trim()

  // Build details object from selected fields
  let detailsObj = null
  if (selectedDetails.length > 0) {
    detailsObj = {}
    if (selectedDetails.includes('location_name')) detailsObj.Location = lot.location_name || 'N/A'
    if (selectedDetails.includes('tcp')) detailsObj.TCP = formatNumber(lot.tcp || 0)
    if (selectedDetails.includes('area_sqm')) detailsObj.Area = (lot.area_sqm || 'N/A') + ' sqm'
    if (selectedDetails.includes('price_per_sqm')) detailsObj['Price/SQM'] = formatNumber(lot.price_per_sqm || 0)
  }
  if (customDetails) {
    detailsObj = detailsObj || {}
    detailsObj['Additional Info'] = customDetails
  }

  // Generate a unique key (same as before)
  const key = Date.now() + '_' + Math.random().toString(36).substring(2, 8)

  // Insert into Supabase
  const { error } = await supabase
    .from('post_previews')
    .insert({
      id: key,
      lot_name: lotName,
      images: selectedImages,
      details: detailsObj,
      details_text: detailsText,
      caption: caption
    })

  if (error) {
    console.error('Error saving preview:', error)
    alert('Failed to create preview. Please try again.')
    return
  }

  // Preview URL
  const previewUrl = window.location.origin + '/lot-preview.html?key=' + key

  // Facebook share dialog
  const quote = encodeURIComponent(previewText)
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
window.downloadSelectedImages = async function() {
  const selectedImages = Array.from(document.querySelectorAll('.post-image-checkbox:checked')).map(cb => cb.value);
  if (selectedImages.length === 0) {
    alert('Please select at least one image to download.');
    return;
  }

  const zip = new JSZip();
  const folder = zip.folder("lot_images");

  // Download each image asynchronously and add to zip
  const promises = selectedImages.map(async (url, index) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      // Extract file extension from URL (fallback to .jpg)
      let ext = url.split('.').pop().split('?')[0];
      if (!['jpg','jpeg','png','gif','webp'].includes(ext)) ext = 'jpg';
      folder.file(`image_${index + 1}.${ext}`, blob);
    } catch (err) {
      console.error('Failed to fetch image:', url, err);
    }
  });

  await Promise.all(promises);

  // Generate zip file and trigger download
  const content = await zip.generateAsync({ type: "blob" });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = `lot_images_${Date.now()}.zip`;
  link.click();
  URL.revokeObjectURL(link.href);

  showToast('Images downloaded as ZIP!');
}
// Toggle select all / deselect all images
window.selectAllImages = function() {
  const checkboxes = document.querySelectorAll('#postImageSelector .post-image-checkbox');
  const allChecked = Array.from(checkboxes).every(cb => cb.checked);
  
  // Toggle: if all are checked, uncheck all; otherwise check all
  checkboxes.forEach(cb => cb.checked = !allChecked);
  
  // Save draft and update preview
  if (currentLotData) {
    const draftKey = `postDraft_${currentLotData.id}`;
    const selected = Array.from(document.querySelectorAll('#postImageSelector .post-image-checkbox:checked')).map(cb => cb.value);
    const draftData = {
      caption: document.getElementById('postCaption').value,
      selectedImages: selected
    };
    localStorage.setItem(draftKey, JSON.stringify(draftData));
    updatePostPreview();
  }
}
window.deleteGalleryImage = async function(index) {
  if (!currentLotData || !currentLotData.property_images || !currentLotData.property_images[index]) return;

  const imageToDelete = currentLotData.property_images[index];
  if (confirm('Delete this image?')) {
    // Delete from database (property_images table)
    const { error } = await supabase
      .from('property_images')
      .delete()
      .eq('id', imageToDelete.id);   // assuming property_images table has an 'id' column

    if (error) {
      alert('Error deleting image: ' + error.message);
    } else {
      // Remove from local array and re-render edit mode
      currentLotData.property_images.splice(index, 1);
      enableEditMode();  // refresh the edit mode UI
      showToast('Image deleted');
    }
  }
}

// Helper to convert company name to ID
function getCompanyId(name) {
  const map = { 'BayLeaf': 1, 'DreamLand': 2, 'Donson': 3 }
  return map[name] || 1
}

// Add form submission (unchanged)
document.getElementById('addLotForm').addEventListener('submit', async function(e) {
  console.log('Form submitted');
  e.preventDefault()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    alert('You must be logged in')
    return
  }

  // Ensure agent exists
  const { data: existingAgent } = await supabase
    .from('agents')
    .select('id')
    .eq('id', user.id)
    .maybeSingle()

  if (!existingAgent) {
    const { error: insertAgentError } = await supabase
      .from('agents')
      .insert([{
        id: user.id,
        email: user.email,
        full_name: user.email.split('@')[0]
      }])
    if (insertAgentError) {
      alert('Error creating agent profile: ' + insertAgentError.message)
      return
    }
  }

  const formData = {
    project_name: document.getElementById('projectName').value,
   lot_number: document.getElementById('lotNumber').value.trim() || null,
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

  // Interested buyers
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

  // Image uploads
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
  loadDashboard()
})

// Initialize on page load
document.addEventListener('DOMContentLoaded', loadDashboard)