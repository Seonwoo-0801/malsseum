(function () { var H = new Date().getHours(); document.documentElement.setAttribute('data-time', H >= 4 && H < 11 ? 'am' : H >= 11 && H < 17 ? 'noon' : 'pm'); })();
