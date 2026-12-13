// Read at response arrival, before a click's navigation/auto-wait can discard it.
export async function clickJsonResponse(page,predicate,click){
 const captured=page.waitForResponse(predicate).then(async response=>({response,body:await response.json()}));
 const [result]=await Promise.all([captured,click()]);
 return result;
}
