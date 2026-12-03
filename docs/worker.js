import { buildModel } from './model.js';
let model;
self.onmessage = ({ data }) => {
  const { type, token } = data;
  try {
    if (type === 'init') { model = buildModel(data.problems, data.reviews); self.postMessage({ type, token, overview: model.overview, summaries: model.summaries }); }
    if (type === 'detail') {
      const history = model.histories.get(data.id) ?? [];
      const page = Math.max(0, Math.min(data.page ?? 0, Math.max(0, Math.ceil(history.length / 50) - 1)));
      self.postMessage({ type, token, id: data.id, page, total: history.length, history: history.slice(page * 50, page * 50 + 50), chart: history.slice(-200) });
    }
  } catch (error) { self.postMessage({ type: 'error', token, message: error.message }); }
};
