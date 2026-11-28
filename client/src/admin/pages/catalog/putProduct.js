import { adm } from '../../adminApi.js';
import { confirmBox } from '../../ui.jsx';

/**
 * PUT /products/:id. The server answers 409 "needsConfirm" when the price moves by more than 50 %: the person is asked,
 * and on "yes" the same change is sent again with confirmJump. Returns the saved product, or null when the answer was "no".
 */
export async function putProduct(id, body, tr) {
  try { return await adm.put('/products/' + id, body); } catch (e) {
    if (!e.body?.needsConfirm) throw e;
    const { from, to, pct } = e.body.jump;
    if (!(await confirmBox(tr('The price changes from ৳{from} to ৳{to} ({pct}%). Is this correct?', { from, to, pct }), { confirmLabel: tr('Yes, save') }))) return null;
    return adm.put('/products/' + id, { ...body, confirmJump: true });
  }
}
