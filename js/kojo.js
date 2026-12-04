'use strict';
/* Parallel Worlds — KOJO : module de rendu autonome (chargé APRÈS js/art.js).
   Il SURCHARGE proprement les fonctions KOJO de art.js :
   - les deux images pixel art fournies par le joueur (toutes deux de face) :
       KOJO_PNG     = pose debout, bras le long — sprite de jeu (20x28, échelle 1:1) ;
       KOJO_SKIN_PNG = pose « mains dans les poches », bandeau — le SKIN EXCLUSIF
       « KOJO INFINI » (aperçu des menus quand le skin est équipé).
   - KOJO_SIDE_B64 : VUE DE CÔTÉ GÉNÉRÉE pour le jeu (le gameplay est de profil) —
     frames dessinées dans la palette exacte du sprite : cheveux, torse, bras et
     jambes bougent réellement à chaque frame (course, saut, chute, attaque,
     spéciale, parade, touché). Le flip du moteur gère la gauche.
   - le repos et la charge gardent la pose de FACE de l'image fournie, animée par
     découpage de lignes (chevelure qui ondule, corps qui respire, jambes).
   - les SKINS EXCLUSIFS (doublons LÉGENDAIRE/DIVIN) ajoutent une aura unique :
     VORTEX PRIMORDIAL, ÉCLIPSE TOTALE, KOJO INFINI — aucune ne se ressemble. */

/* ----- assets (images fournies + frames de côté générées) ----- */
var KOJO_PNG =   ''
  + 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAcCAYAAABh2p9gAAAFp0lEQVR42pWVf0zU5x3HX9/v947jjuOOOxDohG41WKjXscLArVSiNqzY6Um2RmYUXTY3f2w2xu4PI3VN7TJmslkzxf5IIMsaTRfMFoe29oc4GVtHnI7DDhwFLFSP47jr/QDk7r4/98eUFIK0e5Lnn3fe7/fzfj75PJ8HvsDyer0HvV7vwc9ivb29BQtxTfOBQ4cOfS2RSHzps1gkEvEYhkFzc3P+3r17x0+dOlW3devWJsAzXy/MBzZs2HC8q6tr56pVqyxWqxWA6upqAIaGhs5UVlY2+v3+puHh4TU5OTk/PXLkyJk5ht3d3Y7Dhw8/l0wmZ8HS0tKfHDhwYInL5UJVNRRZxWqz0NraysjIyAWn0/n02rVr2blz54X+/v5vz7myruumcDhcpqrqxvr6egA2b96My+VCUzXi0WnSrWkA7Nixgzd+f/rprQ2bCYVC1NbWrggGg8dzc3N/d+PGjR4AqbW1NbFly5bLiURCWr58+eMNW76P0+lAMkkICEgmCavNMpugpKQEc5oZu92Ox+PJWr169Tcikcj6RCLxo9OnT58zAYRCIU9RUdH+dbXrEUQBs9mEYRhMBKPkPeCeU+NYZJrcB1zIKQU5IVBeVklxcXHB4Ecf8+prJwbFjo6OL7vd7os7fvhjHJlOnFl2BFFAVTTklIKqarNmqqohywqKopFmMbP0wRxSSZnQeJy33mpn+/bt68XCwsJxwxCOtrW1YTJJCIJAKqVwe3SCwcEBJgLRWcOJQJTBwQFujwaRZRVJkjCZJc62/xFB5KjFYvmbpOv6Pkem88Vn9+4jy51JKikTHIty9Vo3'
  + 'f//gEhl2BwUFS9FUjatXr3Lp0tsYSDgzszHfrW/ZY+X4fL6q3l5fVPT7/eWKonC5s4NIeJKJ8Sjt589ya7SPhmfW8cqrzQQDUYKBCM0nj9PwTC23Rj/k3PmzjN0OExqPcbnzEqqiEggEyoXu7m7Hnj17Xlj2UNHP1j21nj+f+xPeddX8s+c6oijyaMnDxGZEMCArQ+ff//kIXTeoKPsq59/pos77Xd55721GRoePnjx58iWppaUltWvXruuRaMSmqVOV4dA4vr4AN2+nEDIeYXImjfcuvEtf/xDxhIWYnE88mcmHvmukSUlEUWPqzp1Xqqqqjmzbtu1TCaCzs3N6amoy46GvLN1ks9n43neeYkZcTnxyhmynwG9eaGBT3Rr8cQfhSIr0NJkfbPomE+EwmqbQ8Ze//rq9vf3KnLfc1tZmf//9d5vKHi1+dk3V13G7shHQkSSBjHQzADMpHVXV0HSNWDxO5z+u8a/egRPfqq1trK+vn15wONTU1Lx28+bN6mO/+vkKm8WM22HjkYIcAPpvhYlOzTCTUth/8Bf9y5Yt67p48eLuRafNveXxeIzRW2EeKypkn/cJDEPjt+c/4PrQGA8WZtPX17egdkFw5cqVjZPT0i9l1YIiJwEDTVMoyDOYnHEAMg679vyVK1ea5mul+cDGjRuP+8dTz6VkyRQNf4wlPRMAUZQQSDER9COluVE1cdUTj5flDgwMXFjQsLKystZqtbaHIvoaWTbZPp0YJJWcJCMzd5Y8OSUTj40hp+6QZnGbIpEpjysrvaGoqGh4bGxsGEC8R1YUxVHzZPWKP7S8ZC/1ZHPs5aYT7mz3vPwG7mw3x15uOlHqyebNlhftNU9Wr1AUxXGPMWvo8/nOjHwSaNy9/3lKSh6uq6'
  + 'gof10QBFRVRlWSqEoSXZMRBYGKivLXS0qK63bvP8TIJ4FGn8935nN/up6eHk9eXr5hSXfM2Xl5+UZPT4/nfjrTYqYms4UleYUoSgIBAZM5HUMLLRrEtHjO/3WVIifuHpB+/8b9YoYGuq5hGDoAuq4hYCyqED+vlmaTCkYSSdIRheSs+f+dUNf1VH7eEmKxGG6X7S4qk7UkF13XU/fT/Rfqx3vJQdDjQgAAAABJRU5ErkJggg==';
var KOJO_SKIN_PNG =   ''
  + 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABMAAAAcCAYAAACDBoQZAAAFT0lEQVR42o2UXUyTVxjH/7zvW/pJKe3bt7aUomXTCloIH5EgZAEmCZRBuNiF0WnCZjC7IIsXMySSmGWZyW52ZYJeeCG78mKDDNEQWGfNELFjw4iDBTAwPqUt/eJt+9LTswsDEflw/6vnPM85v+c5z3lygHfkdrt1brdb43A4eh0OB+3s7KwFgGvXrl1wOBy0vLy898WLF3q3263DQerv7zeePn36R5fLddNut3sePXpEy8rKaE9PT1NlZSXt6+ujRUVFnrKysptnzpy5093drX37fNqW0draavH7/d/n5+efCwaDcDqdaGxshIzj0NTcjPv370MURfT09GB2dhYsy8Lr9d5QqVQ/PHz4cA0AWADo6OgwDg8P3zCbzRcKCgqQnZ2N0tJSaLVayGQyVFRUQK/XgxACvV6PSCQCi8WCubm5qsnJyeT58+efjY6OJtiSkpLMYDD4nclk+sJoNKKwsBC1tbWQy+UAALVaDUIItFotYrEY1Go1nE4nVldX4ff7odVqqyYmJtDe3u7lTCaTMpVKHausrEReXh7cbjc4jkN5eTmWlpagUChgNBohiiLC4TAEQYDH48HIyAhaWlowPj6OQCBQzDCMkqWUKlmWreN53pFIJFBcXAyFQgG5XL5dCaUUm5ubCIfDIIQgEokgLy8PY2NjiEQi8Hq9T3mef8AeP358vKmpqWJlZQUNDQ2w2WwwmUyQy+UQRREajQYMw4AQglgsBp1OB4PBgKysLPA8D4/Hg/r6eufIyEgLk0wm23t7e5GTk4O7d+8CAGKxGAghMJvNYFkWi4uLkMlkMJlMSCaTkCQJhBDc'
  + 'unULJ06cQHd3N8xmczvrcrnmBEFYHB8fb7x8+TIEQYAkSWBZFsFgEOnp6QiHw1CpVAiFQmBZFqlUCkqlEjabDV1dXbBYLA01NTWDzO3btzcNBkNgcHAI9fWf4Pr1bxCNRrGwsAAAmJqawvr6OqanpyFJEpaXlxEKhXD1agdcrmYMDz8BIWS+ra1tk9saWlvuUZx01mDwt1H89HMz3qdMvQ0Nrs8x+rRv27cNK/zAjNoSHZ6MrOOQ1flemG9lCi2VZgSWDDthlNLpDJ3u5e/PxvJzBTlKCw0Ay+5PIkk8+UOOX4efQqfXexmOC+yI19XVFVoslv6OLy/RyORzGp2ZotHZf2jnla9o28XP6LcdV9/4ZqZo5O9x2n7xHFWr1XcOHz6cu8XYTj8zM7NaUVHxlz8QOJKpUX5ot+UiLY0BSaWQYzbDnpsLm8UCmtzELwMDGJmYfCDGE1dmZ2f/3fVrbKmmpiafo6kuURSrkMbsviIl0OsNj+Mk1TowMDD9dmhXYwRB6PSFFZ9CcQTJNAOS0GNldQ3p2mNv1gyPlde+XBknbczPzw/tC6uurr6+/Jp8HQ75wTAMVBoeDMMhthFAhs4ChuWw7p/HRjQIMZaq0mq4l6FQ6OWu0QCAaDSKhERBKQWlqT0fktIUKKVIJCRshEM7Yty7mxOxMJLJxIEzlohH9vTvgh3JViMWZ3EQLtesBijFzLz/YBjLsmAYBr6VaUTDawAAMepDPLHxxhbXkWXTA5TuSrLjAYqKimIzr1499wfWD6Ur9GaVxoDlheeIieuQEhswCHaQpIR4PPSnGI/f4Hn+8draWuDAnlit1ntHCz6mpz66RDO0PD179uwVTYaRnvroEs1zVFOn03kP/1dWq/WeQplJ1RkCVSpVdG'
  + 'hoqIBlOarOEKhCod0XxuwHtOWYcLLAjvR0GQBAqVTgZIEdVquwbxF7wkwmk0QIgc/nA8/zm4QQSRAE+Hw+UErB87y017n/ABkKT5pn+0IxAAAAAElFTkSuQmCC';
var KOJO_SIDE_B64 = {
  run: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABUUlEQVR42u2Wv07DMBDGz27UGaEM2T0h3cobZO3ehbUPxcrCzpo3YCRSp9uoFEFALGApUggDmDrCaXyJE4mqJ0WRnZO/333+F4BT/IdQSjVj2odChobgiHsLa60brXVji9h9dtvOCw7QJeh6fCEiLlCe50Edlpzkoii8viEiEJHwGVP4TgO3cl+IiFN9kiSjxAY7YFzIsswJgYhwcXn1p397f9MLJscuoi7x4A64XEBEAAC4u7125q/Wm+kcMOJEJFbrzX7A3cN0DtgupGkKVR3/9i8XZcsJn+oHA9jCdhgI4wgRCXMidsEEBbBBTFR1DMtF2QkQwUSxFySYdBvOehccJcCg81sp1by+fTq/nZ9J1r0QcQVdAu2dUc4/BUQkzNar6jjsT2lf9WMhZOi9z4XwWgMf7y8/729H+hbZU7FtOXgon+3A4+6ZNcfc/FPMHl/2jQFVFZ2FpAAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABPElEQVR42mNgGAVEAGVl5f+U8PEBJmo7ghTLibb4+/fv/79///4f2RJkMWQ+sjqqOwCXhdgwsY5gIdVBV65coWoIM5Gi+MWLF0TJ6ejoMNy9e5eRGDMZiY0GUn1OrCNYSPG9hIQERZaRHQKwUNizZw9WR+jo6DBomsZiiF8/vZigw5goTUS4LKd6CGALBR0dHQYGBgaGzStmYVXvG5FGuxCAxfvdu3cZfSPSEAY+vUy7EEAOBRcXF4Zff0Xg4mzMb1BCghjfk5wI3334xyAkwIRiMTKAOQIWIsQ4gImBysA9tIp2JSEtwKgDqOoA5MRJ1coIV47ABoQEmMiuFwYEMJLrc2SfKisr/4cFPxvzG5JCYDQXDLgDSG6Ufvv6FkpD4h4W369eXEdJK8SmA4pC4MnT11g7IrjER8GgBAD3WeG/W+Q9iwAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABU0lEQVR42u1WsWrDMBQ8KyFzCC4Y0s1TQR3zB167d+narZ/SH+jqpXvpV3Q1dNJmg8FO6dIKDI47BAnVqOmTIxNafGCQbOG7d++dMTBhAgFxHHfH7A+B+RbhQk4mllJ2UsrOJDHvmXvznHcBPxHaLqqIuaugLMu8OsxcDpdlSXrGOYcQIqC8M6C2wbVyqoi5S/VRFOmXK0GccwDAxebm2/n9Pu1+E0FqgRAiSJJE22y6odavL6m+Z669D6HNagB4enwAAFxd3xrr1N8Q9l1Q5E0bamIAeL6/Gy8F/coVuYnd+lILogyhkwCbCwDQtCGaNtQuUMnJMexH0la5icWsJgtgGAnqkz16Cg6166QOjJ4CXwiG9vftfWd9tloysv1eZmC1ZDqKe9R/qwVs6ISryofm/3+k4PNjCwDIiwqLWY28qJz/ir05kBcVztdng0RMOCm+ACkz5GnftZaNAAAAAElFTkSuQmCC',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABPElEQVR42mNgGAVEAGVl5f+U8PEBJmo7ghTLibb4+/fv/79///4f2RJkMWQ+sjqqOwCXhdgwsY5gIdVBV65coWoIM5Gi+MWLF0TJ6ejoMNy9e5eRGDMZiY0GUn1OrCNYSPG9hIQERZaRHQKwUNizZw9WR+jo6DBomsZiiF8/vZigw5goTUS4LKd6CGALBR0dHQYGBgaGzStmYVXvG5FGuxCAxfvdu3cZfSPSEAY+vUy7EEAOBRcXF4Zff0Xg4mzMb1BCghjfk5wI3334xyAkwIRiMTKAOQIWIsQ4gImBysA9tIp2JSEtwKgDqOoA5MRJ1coIV47ABoQEmMiuFwYEMJLrc2SfKisr/4cFPxvzG5JCYDQXDLgDSG6Ufvv6FkpD4h4W369eXEdJK8SmA4pC4MnT11g7IrjER8GgBAD3WeG/W+Q9iwAAAABJRU5ErkJggg=='
  ],
  jump: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABYklEQVR42u1WTUvDMBh+0pXpScaYUPD4noR49B/0qPddvHrzP/gH/ANed/EuHvcDpNeynUIFFQrOj1tgsMWDtGRtp0nMmEgfCCRN2ufJ+755GqCFAYhIEZEyGVfnvJBLKZWUcoVEf6aP9XXeBawjbGqmIkJbQWmaek1vYLM4z3OjOc45hBDM5JvMNA22OzcVEdrsPoqiX5E5p0AIweI4/jYFrghdXuKcl8XIOQcAnAwva1U/TUY/RsaqCIsoVMkPj88wTUYrxBtzxCzLaqZERGqSjNUkGdf6Xo9htRaISM0XAwDA6fAcAHB3dbE5H9BFAEBBrmN5cFQKMjkZzCUNTcQA0O3McHtzbUzuXYAuxFRAgC2jFbB1AczVkN4+lo1z/V5g9WNiruT93lfwiv58MUC3Myv9wfQkOBnR+2vGCvICjw/3bJ05ef8bEpF6en7Rwr7/N67uO7t7ZfN6M27R4l/jE8LbB2JZ7nDLAAAAAElFTkSuQmCC'
  ],
  fall: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABVElEQVR42u1WPU/DMBB9+VBmVGXI7qmS1/6DrOwsrPweZlYWRiRmfkHXiLJYWUCKSkAsYClSCAMksq0Uzq6rdMhJkeP4kvfune8cYDaCMcY6xlhHmZtrXsCllJ2UUgNRn6lz1c87gV2AYxeVRGxLqCgKr+kNbZyrqiKtcc4hhAgo3wyoabCNnEoitok+y7K9wJxTIIQI8jz/MwWuFru8xDkfNiPnHMvVOZYraLt+s74mqWK1CXsVTPAeUAU/WEcsy1LrBw/r+2FU7702ozESPQEV8PH2UiPirQxNAk2bIolqNG0KAEiiGnc3V4PP6dmF3z5ggo9ZT8IG3CsBlYgNgRAT20xgcgJOZfj2/jW6tjgJnQ+l41dAjdyMVC3PScpQCBEkUQ0AaNoUNudAuG/0R1MFriqQf0g+P15/xx9FdqmwrTaacv+p5aTA0/MLKUKq32yT2jeXAypYvAMfCAAAAABJRU5ErkJggg=='
  ],
  attack: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABXUlEQVR42u1Wv2uDQBh9GskcgoO7U+DWrIWCa/csWftHdc3Svav5C1yPZDpcWpA2DVnaA8HYIVXOapL7/IEN+IGc98v37t27zwOGuBCu66ZN6jphtkWiDvhVYCllKqVMVRC1Ta2r41oncA6w6qGSsHQHcs478ZmpMyiKIq0+xhiEEAaFgHFtG6grp5KwdFbvOE4rYGQFMhV83y+QYIyBcw7GGABgNl8W5myDlTYxsw7rDHw2X+bg22DVbUYMw7B0JDfBOt0E69J7J0kpI6B+/BKJ1jzw1wue5yFObIxHu7wEgJfnJwDAw+KRZEySB+7uF4gTGwBKZR1wsgIqWFWMRzsyARM9x0CgdwIGNR/sD8fKvunEbPxfuC0F1BWrR5R6FG/LhEIIYzo5TdkfjvlNWAhhZCk5TmzSDbl3Baw6k76/Pn/L0/5ne/4ebQt+0fFCYwVe3z4qJT/XPsS/ix9nAiT0LqlotwAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABYElEQVR42u2WvU7DMBDHz27VGaEO2T0heeUNsnbvwtqH6srSvWvegJFInW6jUgRtxQKWKhUzgOEKruNPxNCTosjxx/3ufznbAGfzMCGETmm7jOeGCHHu7VgppZVSmjqh32ibjssOcMqh7fGFGIYCtW2bVWEeMrjrOq8+KSUgIvNZk/mmITRyX4hhSPRVVSU5i1bAqNA0jRVCSgkAAFfXN7/6Vne3Tjie+hO5nGdVwKaCkV4IoZeLuXXOZDorowDNOyKyyXT2vej6vowCVIW6rmF/GB/1jQYboEr0RR8FYCB+OjcAAADLxfzLudkRT4FEKQAAYAOwwewPYxgNNvkAXArYAPpSkFyGLvPZnIoCZD+MShiLnSiE0LvnN2vf5QWPPhv+pwI0Wlt0tCpcJVfsH0BERus+6624L/pUCJ677kMhvG5Ery/bz/eHIn05fuxWRwpmPY4f1k9BOQ4df7Y/t3feTRCr3KpqtAAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABWElEQVR42u1WPWvDMBQ8KSZzCBm8aypo7T/wmj1L1/yorF2yZ/U/6FhDJm0NmDYtXVpBIFWHVK2SyLYUPxcCPjBG1sfdu6cnGehxDRBCmDbtOnBqETHkwcRaa6O1Ni6J+81tu+PIBVQR+p5QEUmsoKIoSB3mMYPLsgzqk1JCKcVC1mShaYiNPFREEhN9mqatyC52wLqQ57lXhJQSAHBze3fWt364rxXH226iOnJSB3wuWOuFEGa1XHjnTGfzbhxw866UYtPZ/G/RzWM3DrguZFmG3X5y1DccbOE60RR99CZ8e/8CAIxH/IzcCgCA1XLxS25PxCohpAJ8Ynb7CYaDbaWABB3iQKrojuIu0Atgl050N+UpxiNOfxu6FXC6uBDC2Kqo2/GdpUApxdyyI/0pbYq+rQhOXfexIoIOos+P15/3wZGmHD+X6yMHSW/Dp81LVI5jx/f4d3wDU6YQi1+uJi4AAAAASUVORK5CYII=',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABPElEQVR42mNgGAVEAGVl5f+U8PEBJmo7ghTLibb4+/fv/79///4f2RJkMWQ+sjqqOwCXhdgwsY5gIdVBV65coWoIM5Gi+MWLF0TJ6ejoMNy9e5eRGDMZiY0GUn1OrCNYSPG9hIQERZaRHQKwUNizZw9WR+jo6DBomsZiiF8/vZigw5goTUS4LKd6CGALBR0dHQYGBgaGzStmYVXvG5FGuxCAxfvdu3cZfSPSEAY+vUy7EEAOBRcXF4Zff0Xg4mzMb1BCghjfk5wI3334xyAkwIRiMTKAOQIWIsQ4gImBysA9tIp2JSEtwKgDqOoA5MRJ1coIV47ABoQEmMiuFwYEMJLrc2SfKisr/4cFPxvzG5JCYDQXDLgDSG6Ufvv6FkpD4h4W369eXEdJK8SmA4pC4MnT11g7IrjER8GgBAD3WeG/W+Q9iwAAAABJRU5ErkJggg=='
  ],
  special: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABVklEQVR42u1WvWrDMBg8q6ZzCBkMHT0Vvo59A6/Zs3TNQ2Xtkj2r36BjDZm0NWDa1HhpBYHYHVIZuVViSbbrBnJgbFk/dzp9nyTggnNCGIZlm7IOrC8RJuTWxEKIUghRqiTqP7WstutcwDFC3dMkwncVlCRJJxNjLp3SNDWqIyJwzr1TY3m2y2A78yYRvsvsgyBwImvtgHQhjmOtCCLC7f1DVV4/PTYKYl1lyU/y3hzQuUBEWC0Xv9pNZ/P+HSCi+oCb5/7TEACiKKpSbrefYDqbAwCKmzvj2TsH4W4/0dZdX22xWi4qMX8uQIqQrsjvU0I6ywIJKc6EvNVZ0ATTDYlhYAwuwHkjyvJCWzceMavzwHchzvKiRlTPjO15LQGzjezx6NAly4vq4sk599T8t7kLDu6A0z7w+fH+/T6sv4yF13RdixeTYGztwMvmTWv5sf8X/Dt8AbqU8b50EeuUAAAAAElFTkSuQmCC',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABUUlEQVR42u1WvU7DMBD+nEadUdUhu6dKXjuyZe3ehbUvwFvwCKxd2HkMRiJ1uq2VolJQl2KpUgkDWDiV09rmICDlpCixL7n77rsfB+jEU6SUlZSy8lkf61ica60rrXXNib1nr+332AE0OXRdPiDSGEBFUbAFl4R+UJall04pBSIS5+yJkDSERu4DIg2NPsuyaGffSgERiTzPT6YgRlIOI0opjMZXGI1Rq/rFw/wsK0FF6GLBOG+FAaUUAODm+tKpn0zn/G14zAIRicl09mVw9RhkT8RELqWs9odhba/f2+D+7taKfubVFQmHcwDYH4YwTNiMsDPQBMBmwgAyz6eYSMAsBpyPc7Y50FSsP3IYcUvrAKLb8GX75tQNLpKoQ+l/MGBHbkdqt2a/twlioCvC1gEED6LX3fPn/SP3Jt/rclGrlV8ZRMvVE1z//k37nfxJeQetyuuJrFPcjAAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABWUlEQVR42u1WvU7DMBC23agzQh2y34SUlZEta/curH0B3oJHYO3CzmMwEqnTba0U0RZ1aS0hgRkg4hKc5PwTYOhJUWTfyd93393JFuJkDAMAAwCGs276ooBrrY3WugZC9+iaxkUn0AZo+7gkEldCRVFELa9yCS7LkuXLskwgouScKbllcM2cSyJxyT5N0yAw7xIgoszzvLMEvpaEHlBlDwDm4vL6h3/5uOhUh92ENhX6wAdVoFn325sra9x0tog3hm29gIhyOpt/H7p+Yp8pfRUAAPP6NqntjUdb8XB/R7Kf906HigVOQSl43+UkfcCFEKKNAFWjihuPtq1KyNgKNAkMUgKXpo16GQ1hf04gaAxf9u9W3/mZ8r6c/qcCNFtbdnQqukZusB5AREnn3uVRqkKzDyWhYs+9KwnWdXw87L7+n4r01fi5XNYUjPIgqWy13jjV2DX+ZL9uH2lxFZXDMNrGAAAAAElFTkSuQmCC',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABVElEQVR42u1WsWrDMBA9ycazMR28aypo7R8YMmUsZOmaj+inZO3Svav/oGMNmW5LwCRuyNIKCok7pHJlKreSLTUt+IExOkt6796dLQOMMABjrB4y/g7UtQgbcmNiIUQthKhVEjWmjtV5zgV0EeouUxGhraCiKJw6TG0ml2Vp9IxzDohITPYkpmWwzdxURGiTfZqmg8h6OyBdyPNcK4JzDpdXN1/iy8e7H4XRoU3URe7cAZ0LnHMAAHi4X2jnT2dzfw7IuiMimc7mnxuun/w5oLqQZRm8HS6aeBRULSdMsrduwt3+CElMW8QqpAjpiIkACo4xub719yX0gVGAUwFqczo9jLreCB2SmPY+F84C0jdzNVPGWC3tj4LKyoH/1YSISJL4tGS3PzZ/wIhIoqBqGtHLb7kvhH0Wvb48f9xP9Zc135TLVr/8ylmwWm+1lnfFR/w5vANhQ++/4YnPOAAAAABJRU5ErkJggg=='
  ],
  block: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABUUlEQVR42u1WPWvDMBA9f+A5hAzeNRVu7T/wmj1L1/yorl26d/U/6FhDptsaMK0bsqSCQuMOqVLZKOUkSyaBPDBGsqT37t1JMsAVDAgh2iHt/xD7FmFDziaWUrZSylYn0fv0tj7Ou4BThKaHKyK1FVRVlVeHY5vBdV2zviEiEFHEWTPipsE2cq6I1Cb6PM8HkTk7oFwoy9IoAhHh5vau07d6fmCJiocWkYk8iAMmFxARnh7vjWPni2VYB1Te54vl32Lrl7AO6C4URQFf3zMAAMiSpuMEN3rrIgSAI6ki7ouwIR8soI8saUCNyZJmnF3QJ1ZtrgteBPRdsUmBFwGjXUYh4LQNN9u98dt0EjvfCZfhgB69Hq0QonXZAZdXhEQUTSeHKZvt/ng4EVGknwVBfstDIXWZ9Ln7+H0f8q9y/lavOvUyylH8un43Wn6q/4qzww8RPfydw5839QAAAABJRU5ErkJggg==',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABX0lEQVR42u1WsWrDMBA9ycZTC8aE4t1TQWv/wGv2LFnzUV27dO/qP+hYQyaRpQHT2kmWVBBI3CFVKhul6GzJNJAHxkg+6b17OlkCuOISkCRJ3af9F6htERhyY2IhRC2EqFUStU9tq3HWBZwj1D2mInysoDzPrTpMMcFFURh9Y4wB55yYzElMlwGbuakIH5N9HMe9yDo7IF3IskwrgjEG9w/TRt/89clIFO1bRDpyJw7oXGCMwcvzozZ2PJm5dUCu+3gy+51s+ebWAdWFNE1htx8BAEDglQ0nTLNHFyEAnEglcVsEhry3gDYCrwQZE3jlMLugTSzbpi5YEdB2BbMEVgQMdhi5QKdtuNoctN+ikKLPBNqVPAoprKsFWVcLEoUUbm7vYLcfoa9kl1UDnHMShcchq83hlC3nnKhb0cmt2BX8LoO+ttXP+1gXsvA+inmjXgb5E74vP7WWn+u/4t/hG3oU/ETKlIp5AAAAAElFTkSuQmCC'
  ],
  hurt: [
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABY0lEQVR42u1VvWrDMBA+OSZzKRm8FAqaAlpDX8BjvXvJmufoI3TOmiVjIXOfIKtouggvLZg2LV1aQSBVh7ZCMU58+gnO4ANhn0/29913dzJAZw1GKVWUUoXxq7Eg4FJKJaXcATGfmb65LziBfYB1y4ZEbEOIcx68xBF2Y1mWqBhjDIQQBPtdgimDbeY2JGJs9kmSeIM5lUAIQdI0PVgCH4tdXmKMAeccGGMAAHCd3+iuXy1nVoqgmrCqwj/4cDSG4Wisgc2+OboCi/lU+1k+0X6Wz7x6onEiiqLQBxKlVD0s79Xj3a2+D3oSVsEvLq/0Mgn4gBMs+GY7qI31e2tYzKeQ5RMn6b0JmERcCETQsnUEWidAbMbw/eO7NnZ+Fh3v8DlJBaoZm2NqO45BekAIQfq9NQAAbLYDq59R5Jv9yUyBqwro3/HX59vf9VeRfSq8lKsd5ZrUclLg6fkVlSF2X2et2g+1fhqPwkRxUAAAAABJRU5ErkJggg=='
  ]
};

var KOJOSPR = {
  ready: false, cv: null, flashCv: null, w: 0, h: 0,
  dw: 0, dh: 0,
  idle: null, run: null, jump: null, fall: null,
  attack: null, special: null, charge: null, block: null, hurt: null,
  side: {}, skinReady: false, skinCv: null, skinFlash: null,
  _tried: false
};

function kojoFrameFromImage(img) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(img, 0, 0);
  const fc = document.createElement('canvas');
  fc.width = img.width; fc.height = img.height;
  const fcx = fc.getContext('2d');
  fcx.drawImage(cv, 0, 0);
  fcx.globalCompositeOperation = 'source-in';
  fcx.fillStyle = '#ffffff';
  fcx.fillRect(0, 0, fc.width, fc.height);
  return { cv: cv, flash: fc };
}

function initKojoSprite() {
  if (KOJOSPR._tried || typeof document === 'undefined' || typeof Image === 'undefined') return;
  KOJOSPR._tried = true;
  const img = new Image();
  img.onload = function () {
    const fr = kojoFrameFromImage(img);
    KOJOSPR.cv = fr.cv; KOJOSPR.flashCv = fr.flash;
    KOJOSPR.w = img.width; KOJOSPR.h = img.height;
    buildKojoFrames();
    KOJOSPR.ready = true;
  };
  img.src = KOJO_PNG;
  for (const set in KOJO_SIDE_B64) {
    KOJOSPR.side[set] = [];
    for (const u of KOJO_SIDE_B64[set]) {
      (function (set, u) {
        const im = new Image();
        im.onload = function () { KOJOSPR.side[set].push(kojoFrameFromImage(im)); };
        im.src = u;
      })(set, u);
    }
  }
  const sk = new Image();
  sk.onload = function () {
    const fr2 = kojoFrameFromImage(sk);
    KOJOSPR.skinCv = fr2.cv; KOJOSPR.skinFlash = fr2.flash;
    KOJOSPR.skinReady = true;
  };
  sk.src = KOJO_SKIN_PNG;
}

/* frames de FACE : découpage par lignes de l'image fournie (repos et charge).
   Garde-fou : ne se construit que pour le sprite 20x28 (l'ancien chargement de
   art.js, en 29x54, est ignoré). */
function buildKojoFrames() {
  const K = KOJOSPR;
  if (K.w !== 20 || K.h !== 28) return;
  K.dw = K.w;
  K.dh = K.h;
  const S = document.createElement('canvas');
  S.width = K.dw; S.height = K.dh;
  const sc = S.getContext('2d');
  sc.imageSmoothingEnabled = false;
  sc.drawImage(K.cv, 0, 0, K.dw, K.dh);
  K.scaled = S;

  const legY = Math.round(K.dh * 0.75);
  const hairEnd = Math.round(K.dh * 0.46);
  const coatY0 = Math.round(K.dh * 0.64);

  function frame(sx, sy, dyAll, dxFn) {
    const F = document.createElement('canvas');
    F.width = K.dw + 12; F.height = K.dh + 4;
    const c = F.getContext('2d');
    c.imageSmoothingEnabled = false;
    const ox = 6, oy = 2 + (dyAll | 0);
    const w = Math.max(1, Math.round(K.dw * (sx || 1)));
    const x0 = ox + Math.round((K.dw - w) / 2);
    for (let yd = 0; yd < K.dh; yd++) {
      const ys = Math.max(0, Math.min(K.dh - 1, Math.round((K.dh - 1) - (K.dh - 1 - yd) / (sy || 1))));
      const o = dxFn(yd) || 0;
      const isPair = typeof o === 'object';
      const dl = isPair ? o.l : (o | 0);
      const dr = isPair ? o.r : (o | 0);
      if (dl === dr) {
        c.drawImage(S, 0, ys, K.dw, 1, x0 + dl, oy + yd, w, 1);
      } else {
        const half = Math.max(1, w >> 1);
        c.drawImage(S, 0, ys, half, 1, x0 + dl, oy + yd, half, 1);
        c.drawImage(S, half, ys, K.dw - half, 1, x0 + half + dr, oy + yd, w - half, 1);
      }
    }
    const FL = document.createElement('canvas');
    FL.width = F.width; FL.height = F.height;
    const fc2 = FL.getContext('2d');
    fc2.drawImage(F, 0, 0);
    fc2.globalCompositeOperation = 'source-in';
    fc2.fillStyle = '#ffffff';
    fc2.fillRect(0, 0, FL.width, FL.height);
    return { cv: F, flash: FL };
  }

  function waveDx(p) {
    return (yd) => {
      let dx = 0;
      if (yd < hairEnd) dx += Math.sin(p + yd * 0.5) * 1.9 * Math.sin(Math.PI * yd / hairEnd);
      else if (yd >= coatY0) dx += Math.sin(p * 0.72 + yd * 0.4 + 2.0) * 1.6 * ((yd - coatY0) / (K.dh - coatY0));
      return Math.round(dx);
    };
  }

  K.idle = [];
  for (let i = 0; i < 8; i++) K.idle.push(frame(1, 1, 0, waveDx(i / 8 * Math.PI * 2)));

  K.run = [];
  for (let cph = 0; cph < 4; cph++) {
    const st = [-1, 0, 1, 0][cph];
    K.run.push(frame(1, 1, -(cph % 2), (yd) => (yd >= legY ? { l: -st, r: st } : Math.round((1 - yd / K.dh) * 1.5))));
  }

  K.jump = [frame(1, 1, 0, (yd) => (yd >= legY ? { l: -1, r: 1 } : Math.round(-(1 - yd / K.dh))))];
  K.fall = [frame(1, 1, 0, (yd) => (yd >= legY ? { l: 1, r: -1 } : Math.round(1 - yd / K.dh)))];

  K.attack = [
    frame(1, 1, 0, (yd) => Math.round(-(1 - yd / K.dh) * 1.5)),
    frame(1, 1, 1, (yd) => Math.round((1 - yd / K.dh) * 2)),
    frame(1, 1, 1, (yd) => Math.round((1 - yd / K.dh) * 3)),
    frame(1, 1, 0, (yd) => Math.round((1 - yd / K.dh) * 2))
  ];

  K.special = [
    frame(0.98, 1, -1, (yd) => (yd < hairEnd || yd >= coatY0 ? -1 : 0)),
    frame(1, 1, -1, (yd) => Math.round((1 - yd / K.dh) * 2)),
    frame(1, 1, -2, (yd) => Math.round((1 - yd / K.dh) * 3)),
    frame(1, 1, -1, (yd) => Math.round((1 - yd / K.dh) * 4))
  ];

  K.charge = [];
  for (let i = 0; i < 4; i++) K.charge.push(frame(1.04, i % 2 ? 0.93 : 0.96, 2, waveDx(i / 4 * Math.PI * 2)));

  K.block = [frame(0.94, 0.97, 1, waveDx(0)), frame(0.96, 0.97, 1, waveDx(Math.PI * 0.9))];

  K.hurt = [frame(1, 1, 0, (yd) => Math.round(-(1 - yd / K.dh) * 2.5))];
}

/* pose animée : états d'action = frames de CÔTÉ générées (bras/jambes/cheveux
   bougent réellement) ; repos et charge = pose de FACE découpée. */
function drawKojoSprite(ctx, f, t, s, flash, running) {
  const K = KOJOSPR;
  if (!K.ready || !K.idle) return;
  const SD = K.side || {};
  const useSide = (set) => SD[set] && SD[set].length;
  let set, idx, dy = 0, rot = 0;
  if (running) { set = useSide('run') ? SD.run : K.run; idx = Math.floor(f.stateT / 4) % set.length; }
  else if (s === 'jump') { set = useSide('jump') ? SD.jump : K.jump; idx = 0; rot = -0.08; }
  else if (s === 'fall') { set = useSide('fall') ? SD.fall : K.fall; idx = 0; rot = 0.06; }
  else if (s === 'attack') { set = useSide('attack') ? SD.attack : K.attack; idx = f.stateT < f.ASU ? 0 : 1 + (Math.floor((f.stateT - f.ASU) / 3) % (set.length - 1)); }
  else if (s === 'special') { set = useSide('special') ? SD.special : K.special; idx = f.stateT < f.SSU ? 0 : 1 + (Math.floor((f.stateT - f.SSU) / 3) % (set.length - 1)); }
  else if (s === 'charge') { set = K.charge; idx = Math.floor(t / 5) % K.charge.length; }
  else if (s === 'block') { set = useSide('block') ? SD.block : K.block; idx = Math.floor(t / 12) % set.length; }
  else if (s === 'hurt') { set = useSide('hurt') ? SD.hurt : K.hurt; idx = 0; rot = -0.06; }
  else { set = K.idle; idx = Math.floor(t / 6) % K.idle.length; dy = Math.sin(t / 24) * 0.8; rot = Math.sin(t / 33) * 0.02; }
  const fr = flash ? set[idx].flash : set[idx].cv;
  ctx.save();
  ctx.translate(0, dy);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(fr, -K.dw / 2 - 6, -K.dh);
  ctx.restore();
}

/* ---------- SKINS EXCLUSIFS : une aura unique par personnage ---------- */
function drawSkinAura(ctx, ci, t, s) {
  if (ci === 6) {                     // VORTEX PRIMORDIAL — tempête d'émeraude
    const a = t / 14;
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#3effb0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, -9, 10, a, a + 2.2); ctx.stroke();
    ctx.strokeStyle = '#7cffea';
    ctx.beginPath(); ctx.arc(0, -9, 13, -a * 1.3, -a * 1.3 + 1.7); ctx.stroke();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const oa = t / 9 + i * 1.57;
      const rr = 12 + Math.sin(t / 5 + i) * 2;
      px(ctx, Math.cos(oa) * rr - 1, -9 + Math.sin(oa) * rr * 0.55 - 1, 2, 1, i % 2 ? '#3effb0' : '#c9ffe6');
    }
  } else if (ci === 7) {              // ÉCLIPSE TOTALE — flammes sombres
    ctx.globalAlpha = 0.6 + 0.15 * Math.sin(t / 6);
    ctx.strokeStyle = '#ff4a3c';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, -8, 9, Math.PI, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.5 + i * 37) % 20;
      const ex = -6 + (i * 41) % 13;
      const ey = -2 - ph - (i % 3) * 2;
      ctx.globalAlpha = Math.max(0, 0.7 - ph / 22);
      px(ctx, ex, ey, 1, 2, i % 2 ? '#ff6a3c' : '#ffb03c');
    }
    ctx.globalAlpha = 1;
  } else if (ci === 8) {              // KOJO INFINI — énergie du vide
    const attacking = s === 'attack' || s === 'special';
    const pulse = 2 + Math.sin(t / 5) + (attacking ? 1 : 0);
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t / 7);
    ctx.fillStyle = '#b06cff';
    ctx.beginPath(); ctx.arc(7, -12, pulse + 1.5, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 0.9;
    px(ctx, 6, -13, 1, 1, '#e2ccff');
    for (let i = 0; i < 2; i++) {
      const a = t / 16 + i * Math.PI;
      px(ctx, Math.cos(a) * 8 - 1, -11 + Math.sin(2 * a) * 3.5 - 1, 2, 2, i ? '#7cffea' : '#e2ccff');
    }
    const seq = Math.floor(t / 3);
    if (seq % 3 !== 0) {
      ctx.globalAlpha = 0.4;
      px(ctx, 0, -24 + (seq * 3) % 6, 1, 4, '#b06cff');
      px(ctx, 1, -20 + (seq * 5) % 6, 1, 3, '#e2ccff');
    }
    ctx.globalAlpha = 1;
  }
}

/* enveloppe de drawFighter : dessine la combattante normale puis l'aura du skin
   (le mode admin et les skins sont indépendants : l'aura ne s'affiche que si le
   skin exclusif est débloqué ET équipé) */
(function () {
  const base = drawFighter;
  drawFighter = function (ctx, f, t) {
    base(ctx, f, t);
    if (f && f.skinOn && !(f.hurtFlash > 0) && f.state !== 'ko' && !(f.invuln > 0 && Math.floor(t / 5) % 2 === 0)) {
      ctx.save();
      ctx.translate(Math.round(f.rx !== undefined ? f.rx : f.x), Math.round(f.ry !== undefined ? f.ry : f.y));
      ctx.scale(f.facing, 1);
      drawSkinAura(ctx, f.charIdx || 0, t, f.state);
      ctx.restore();
    }
  };
})();

/* aperçu des cartes : version avec skin (KOJO affiche la pose « poches » + aura) */
function drawCharPreview(cv, charIdx, skinOn) {
  if (!cv) return;
  const c = cv.getContext && cv.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  c.translate(cv.width / 2 + 2, cv.height - 3);
  if (charIdx === 8 && skinOn && KOJOSPR.skinReady) {
    const sw = KOJOSPR.skinCv.width, sh = KOJOSPR.skinCv.height;
    const ksc = 62 / sh;
    const dy = Math.sin(Date.now() / 450) * 1.5;
    c.save();
    c.scale(ksc, ksc);
    c.drawImage(KOJOSPR.skinCv, -sw / 2, -sh + dy);
    c.globalAlpha = 0.5;
    c.fillStyle = '#b06cff';
    c.beginPath(); c.arc(sw * 0.35, -sh * 0.62 + dy, 3.2, 0, 6.2832); c.fill();
    for (let i = 0; i < 2; i++) {
      const a = Date.now() / 700 + i * Math.PI;
      c.globalAlpha = 0.8;
      c.fillStyle = i ? '#7cffea' : '#e2ccff';
      c.fillRect(Math.cos(a) * 8 - 1, -sh * 0.45 + Math.sin(2 * a) * 4 + dy, 2, 2);
    }
    c.restore();
    c.restore();
    return;
  }
  const ksc = (charIdx === 8 && KOJOSPR.ready) ? 66 / KOJOSPR.dh : 3;
  c.scale(ksc, ksc);
  const PREV = [
    fighterPalette(0, 0),
    fighterPalette(1, 3),
    { skin: '#e2d4ff', skinHi: '#f2e9ff', main: '#9b6cff', mainD: '#6a3fc9', mainHi: '#c9b0ff', accent: '#7cffea', accentHi: '#c9fff2', hair: '#6a3fc9', hairHi: '#c9b0ff', eye: '#7cffea' },
    fighterPalette(3, 0),
    fighterPalette(4, 1),
    fighterPalette(5, 2),
    fighterPalette(6, 3),
    fighterPalette(7, 0),
    fighterPalette(8, 1)
  ];
  const f = {
    x: 0, y: 0, facing: 1, state: 'idle', stateT: 4, invuln: 0, hurtFlash: 0,
    onGround: true, pid: 0, charIdx: charIdx || 0, chargeT: 0, skinOn: !!skinOn,
    ASU: 3, AAC: 4, ARC: 9, SSU: 3, SAC: 5, SRC: 14, CFR: 34,
    palOverride: PREV[charIdx] || PREV[0]
  };
  drawFighter(c, f, 8);
  c.restore();
}

/* préchargement (hors navigateur : aucun effet) */
initKojoSprite();
