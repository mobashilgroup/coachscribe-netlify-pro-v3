
exports.handler = async () => {
  const plans = { basic: process.env.PAYPAL_PLAN_BASIC || "", standard: process.env.PAYPAL_PLAN_STANDARD || "", premium: process.env.PAYPAL_PLAN_PREMIUM || "" };
  return { statusCode:200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ paypalClientId: process.env.PAYPAL_CLIENT_ID || "", paypalPlans: plans }) };
};
