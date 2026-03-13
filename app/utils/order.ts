export const parseOrder = (orderId: string) => {
  const orderIdShort = orderId.split("/").pop() || orderId;
  return { orderIdShort, roomTag: `order-${orderIdShort}` };
};
