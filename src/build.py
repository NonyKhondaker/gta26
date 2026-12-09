s=open('src/game.src.html').read()
s=s.replace('/*MODEL*/',open('src/model.js').read()).replace('/*PD*/',open('src/pd.json').read())
open('index.html','w').write(s); print(len(s)//1024,'KB')
