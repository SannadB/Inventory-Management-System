const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),

  // Products
  getProducts: () => ipcRenderer.invoke('get-products'),
  addProduct: (product) => ipcRenderer.invoke('add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('update-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('delete-product', id),
  searchProducts: (query) => ipcRenderer.invoke('search-products', query),

  // Stock
  stockOperation: (data) => ipcRenderer.invoke('stock-operation', data),

  // History
  getHistory: (opts) => ipcRenderer.invoke('get-history', opts),

  // Stats
  getStats: () => ipcRenderer.invoke('get-stats'),
});
