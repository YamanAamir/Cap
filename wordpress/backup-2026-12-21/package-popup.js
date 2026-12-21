// OPEN POPUP
document.querySelectorAll('.open-program-popup').forEach(btn => {
    btn.addEventListener('click', function (e) {
        e.preventDefault();
        document.getElementById('program-popup').style.display = 'flex';
    });
});

// CLOSE POPUP
function closePopup() {
    document.getElementById('program-popup').style.display = 'none';
}

// Close with X button
document.addEventListener('click', function (e) {
    if (e.target.classList.contains('popup-close')) {
        closePopup();
    }
});

// Close when clicking outside popup-inner
document.getElementById('program-popup').addEventListener('click', function (e) {
    if (e.target.id === 'program-popup') {
        closePopup();
    }
});

// Redirect to packages page
document.getElementById('go-to-packages').addEventListener('click', function () {
    const program = document.getElementById('program-select').value;

    if (!program) {
        alert("Vælg venligst et program");
        return;
    }

    window.location.href = "https://studentlife.dk/pakker/?program=" + program;
});
