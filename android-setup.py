import glob, os, re, shutil
def edit(path, pattern, repl):
    s = open(path, encoding='utf-8').read()
    s, n = re.subn(pattern, repl, s)
    assert n, (path, pattern)
    open(path, 'w', encoding='utf-8').write(s)

res = 'android/app/src/main/res'
# Tanda petik di nama harus di-escape untuk Android
for key in ('app_name', 'title_activity_main'):
    edit(res + '/values/strings.xml', rf'(<string name="{key}">).*?(</string>)',
         lambda m: m[1] + "Sendy\\'s Blood" + m[2])

manifest = 'android/app/src/main/AndroidManifest.xml'
edit(manifest, r'<application', '<application android:largeHeap="true"')
edit(manifest, r'<activity', '<activity android:screenOrientation="sensorLandscape"')

# Ikon aplikasi
shutil.rmtree(res + '/mipmap-anydpi-v26', ignore_errors=True)
for png in glob.glob(res + '/mipmap-*/ic_launcher*.png'):
    shutil.copy('static/icon.png', png)
