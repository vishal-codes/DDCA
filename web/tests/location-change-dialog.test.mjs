import assert from "node:assert/strict";
import test from "node:test";
import { loadComponent, renderComponent } from "./helpers/render-component.mjs";

test("dismissal keeps the current location and only explicit confirmation submits the candidate", () => {
  const path = "src/components/echo/location-change-dialog.tsx";
  const calls = [];
  const props = { candidate: { latitude: 42.98495, longitude: 144.38205 },
    onConfirm(point) { calls.push(point); }, onCancel() { calls.push("cancel"); } };
  const html = renderComponent(path, "LocationChangeDialog", props);
  assert.match(html, /<dialog/);
  assert.ok(html.indexOf("Keep current location") < html.indexOf("Analyze this location"));
  assert.match(html, /42\.98495/);
  const dialog = loadComponent(path, "LocationChangeDialog")(props);
  const [keep, confirm] = dialog.props.children[1].props.children;
  assert.equal(calls.length, 0);
  dialog.props.onClose(); keep.props.onClick();
  assert.deepEqual(calls, ["cancel", "cancel"]);
  confirm.props.onClick();
  assert.equal(calls.at(-1), props.candidate);
});
