// Shows phone messages for players who asked for them, and nothing else. It keeps no files, reads nothing and never touches the
// game's own requests. The server can only send one of the words below; anything else shows the last line.
const MESSAGES={
  grudge:['Grudge race','Someone came for you. See who won.'],
  best:['Your best has been beaten','Someone went quicker than you.'],
  test:['Street to Strip','Test message. It works.']
};
const OTHER=['Street to Strip','There is news in the paddock.'];
self.addEventListener('push',e=>{
  let word='';try{word=e.data?e.data.text():''}catch{}
  const [title,body]=Object.hasOwn(MESSAGES,word)?MESSAGES[word]:OTHER;
  e.waitUntil(self.registration.showNotification(title,{body,tag:'paddock',icon:'assets/icons/icon-192.png'}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const open=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(self.registration.scope));
    if(!open)return self.clients.openWindow(self.registration.scope);
    await open.focus();open.postMessage('paddock');
  })());
});
