/**
 * 배포 계정의 비공개 Drive 폴더에 운동 기록 사본을 저장합니다.
 * 스크립트 속성에 BACKUP_SECRET과 BACKUP_FOLDER_ID를 등록하세요.
 */
function doPost(e) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const token = properties.getProperty('BACKUP_SECRET');
    const folderId = properties.getProperty('BACKUP_FOLDER_ID');
    const request = JSON.parse(e.postData.contents);
    if (!token || !folderId || request.secretToken !== token) {
      return jsonResponse({ok: false});
    }
    const folder = DriveApp.getFolderById(folderId);
    if (request.action === 'test') {
      return jsonResponse({ok: Boolean(folder.getId())});
    }
    if (request.action !== 'backup') return jsonResponse({ok: false});

    const snapshot = request.snapshot;
    if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.userSettings ||
        !snapshot.userSettings.backup || !Array.isArray(snapshot.workoutHistory) ||
        !Array.isArray(snapshot.weightLogs) || !Array.isArray(snapshot.restDays) ||
        !Object.prototype.hasOwnProperty.call(snapshot, 'activeSession')) {
      return jsonResponse({ok: false});
    }
    delete snapshot.userSettings.backup.secretToken;
    delete snapshot.userSettings.backup.appsScriptUrl;
    const stamp = new Date().toISOString().replace(/:/g, '-');
    const fileName = 'gym-log-' + stamp + '.json';
    folder.createFile(fileName, JSON.stringify(snapshot, null, 2), 'application/json');
    return jsonResponse({ok: true});
  } catch (error) {
    return jsonResponse({ok: false});
  }
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
