// Exercise the actual profile editor in a disposable Electron session.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
if(!process.versions.electron){
  const f=require('./fixture')();
  try{
    fs.writeFileSync(path.join(f.dir,'data','profiles.json'),'[]');
    const child=spawnSync(require('electron'),[__filename,'--user-data-dir='+path.join(f.dir,'electron')],{
      env:{...process.env,PORTABLE_EXECUTABLE_DIR:f.dir,JOZMOZ_FIXTURE_ROOT:f.dir},
      timeout:40000,windowsHide:true,encoding:'utf8'
    });
    assert.equal(child.status,0,child.error?.message||child.stderr.slice(-1200));
    const profiles=JSON.parse(fs.readFileSync(path.join(f.dir,'data','profiles.json')));
    assert.deepEqual(profiles[0].bandwidth,{download:512,upload:128});
    console.log('Profile editor: invalid values blocked, Persian and Latin inputs persisted, edit restored both fields.');
  }finally{ f.close(); }
}else{
  const {app}=require('electron');
  const dir=process.env.JOZMOZ_FIXTURE_ROOT;
  assert.equal(dir,process.env.PORTABLE_EXECUTABLE_DIR);
  assert.equal(path.resolve(app.getPath('userData')),path.join(dir,'electron'));
  app.on('browser-window-created',(_,win)=>{
    win.hide();
    win.webContents.once('did-finish-load',async()=>{
      try{
        await new Promise(r=>setTimeout(r,650));
        const form=async()=>{
          const el=id=>document.getElementById(id);
          el('btnHeaderNew').click();
          el('profileName').value='Limited fixture';
          document.querySelector('[data-tab="tabProxy"]').click();
          if(el('tabProxy').hidden || el('proxyEnabled').checked)throw Error('network tab');
          el('downloadLimit').value='-1';
          el('btnSaveProfile').click();
          if((await window.api.listProfiles()).length) throw Error('invalid accepted');
          el('downloadLimit').value='۵۱۲';
          el('uploadLimit').value='128';
          el('btnSaveProfile').click();
          for(let i=0;i<50;i++){
            await new Promise(r=>setTimeout(r,100));
            const edit=document.querySelector('.profile-card [data-action="edit"]');
            if(edit){
              const chip=document.querySelector('.profile-card [data-chip="bandwidth"]');
              if (!chip || chip.hidden || !chip.textContent.includes('KiB/s')) throw Error('No bandwidth details');
              edit.click();
              return [el('downloadLimit').value,el('uploadLimit').value];
            }
          }
          throw Error('No saved card');
        };
        assert.deepEqual(await win.webContents.executeJavaScript('('+form.toString()+')()'),['512','128']);
        app.quit();
      }catch(e){ console.error(e); app.exit(1); }
    });
  });
  require('../main');
}
