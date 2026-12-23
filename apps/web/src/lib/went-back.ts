/** Whether what is on screen got there by going back or forward. */
let returned = false;

/** Set by OpenAtTop. */
export function setWentBack(value: boolean) {
  returned = value;
}

/** True while a page someone went back to is coming on screen. It should look
 *  as it was left, not arrive anew. */
export function wentBack(): boolean {
  return returned;
}
